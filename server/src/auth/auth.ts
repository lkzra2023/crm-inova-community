// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import {
  BadRequestException,
  Body,
  CanActivate,
  ConflictException,
  Controller,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  Injectable,
  Ip,
  NotFoundException,
  Param,
  Patch,
  Post,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import bcrypt from "bcryptjs";
import type { Request } from "express";
import { Model } from "mongoose";
import { z } from "zod";
import { objectIdPattern, ZodPipe } from "../common/zod.pipe";

export type Role = "admin" | "agent";

@Schema({ collection: "users", timestamps: true })
export class User {
  @Prop({ type: String, required: true, trim: true }) name: string;
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true }) email: string;
  @Prop({ type: String, required: true, select: false }) passwordHash: string;
  /** admin: everything, including team and settings. agent: day-to-day work. */
  @Prop({ type: String, default: "agent", enum: ["admin", "agent"] }) role: Role;
  /** Disabled users cannot sign in; their contacts keep the history. */
  @Prop({ type: Boolean, default: true }) active: boolean;
}
export const UserSchema = SchemaFactory.createForClass(User);

export const IS_PUBLIC = "isPublic";
/** Marks a route as reachable without a session (login, webhooks, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export interface AuthUser {
  sub: string;
  name: string;
  email: string;
  role: Role;
}

/** The signed-in user of the request. */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Request & { user: AuthUser }>().user,
);

export function assertAdmin(user: AuthUser) {
  if (user.role !== "admin") throw new ForbiddenException("Only administrators can do this.");
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new UnauthorizedException("Sign in to continue.");
    let payload: AuthUser;
    try {
      payload = await this.jwt.verifyAsync<AuthUser>(token);
    } catch {
      throw new UnauthorizedException("Your session expired. Sign in again.");
    }
    // Role and access are read from the database, so a change takes effect at once.
    const user = await this.users.findById(payload.sub).lean();
    if (!user?.active) throw new UnauthorizedException("Your access was removed.");
    req.user = { sub: payload.sub, name: user.name, email: user.email, role: user.role };
    return true;
  }
}

const password = z.string().min(6).max(200);
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const userCreate = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().email().max(200),
  password,
  role: z.enum(["admin", "agent"]).default("agent"),
});
const userUpdate = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  role: z.enum(["admin", "agent"]).optional(),
  active: z.boolean().optional(),
  password: password.optional(),
});
const id = z.string().regex(objectIdPattern, "invalid id");

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

const view = (u: { _id: unknown; name: string; email: string; role: Role; active: boolean }) => ({
  _id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  active: u.active,
});

const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_FAILS_PER_ACCOUNT = 5; // same IP + same email
const MAX_FAILS_PER_IP = 30; // same IP, any email

/** Slows down password guessing: too many wrong passwords lock the login for 15 minutes. */
export class LoginLimiter {
  private readonly fails = new Map<string, { count: number; until: number }>();

  check(ip: string, email: string): void {
    const now = Date.now();
    const limits: [string, number][] = [[`${ip}|${email}`, MAX_FAILS_PER_ACCOUNT], [ip, MAX_FAILS_PER_IP]];
    for (const [key, max] of limits) {
      const entry = this.fails.get(key);
      if (entry && entry.until > now && entry.count >= max) {
        throw new HttpException("Too many attempts. Try again in 15 minutes.", HttpStatus.TOO_MANY_REQUESTS);
      }
    }
  }

  fail(ip: string, email: string): void {
    const now = Date.now();
    if (this.fails.size > 10_000) for (const [k, v] of this.fails) if (v.until <= now) this.fails.delete(k);
    for (const key of [`${ip}|${email}`, ip]) {
      const entry = this.fails.get(key);
      this.fails.set(
        key,
        entry && entry.until > now ? { count: entry.count + 1, until: entry.until } : { count: 1, until: now + LOGIN_WINDOW_MS },
      );
    }
  }

  reset(ip: string, email: string): void {
    this.fails.delete(`${ip}|${email}`);
  }
}

export const loginLimiter = new LoginLimiter();

@Controller()
export class AuthController {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
  ) {}

  @Public()
  @Post("auth/login")
  async login(@Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>, @Ip() ip: string) {
    const email = body.email.toLowerCase();
    loginLimiter.check(ip, email);
    const user = await this.users.findOne({ email }).select("+passwordHash");
    if (!user || !user.active || !(await bcrypt.compare(body.password, user.passwordHash))) {
      loginLimiter.fail(ip, email);
      throw new UnauthorizedException("Invalid email or password.");
    }
    loginLimiter.reset(ip, email);
    const payload: AuthUser = { sub: user.id, name: user.name, email: user.email, role: user.role };
    return { token: await this.jwt.signAsync(payload), user: payload };
  }

  @Get("auth/me")
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Patch("auth/me/password")
  async changeOwnPassword(
    @CurrentUser() me: AuthUser,
    @Body(new ZodPipe(z.object({ current: z.string(), next: password }))) body: { current: string; next: string },
  ) {
    const user = await this.users.findById(me.sub).select("+passwordHash");
    if (!user || !(await bcrypt.compare(body.current, user.passwordHash))) {
      throw new BadRequestException("The current password is wrong.");
    }
    user.passwordHash = await hashPassword(body.next);
    await user.save();
    return { ok: true };
  }

  /** Everyone sees the team (to pick who is responsible for a contact). */
  @Get("users")
  async list() {
    return (await this.users.find().sort({ active: -1, name: 1 }).lean()).map(view);
  }

  @Post("users")
  async create(@CurrentUser() me: AuthUser, @Body(new ZodPipe(userCreate)) body: z.infer<typeof userCreate>) {
    assertAdmin(me);
    if (await this.users.exists({ email: body.email.toLowerCase() })) throw new ConflictException("This email is already in use.");
    const user = await this.users.create({ ...body, passwordHash: await hashPassword(body.password) });
    return view(user.toObject());
  }

  @Patch("users/:id")
  async update(
    @CurrentUser() me: AuthUser,
    @Param("id", new ZodPipe(id)) userId: string,
    @Body(new ZodPipe(userUpdate)) body: z.infer<typeof userUpdate>,
  ) {
    assertAdmin(me);
    // Never leave the team without an active administrator.
    if (userId === me.sub && (body.active === false || body.role === "agent")) {
      throw new BadRequestException("You cannot remove your own administrator access.");
    }
    const { password: plain, ...rest } = body;
    const user = await this.users
      .findByIdAndUpdate(userId, { ...rest, ...(plain ? { passwordHash: await hashPassword(plain) } : {}) }, { new: true })
      .lean();
    if (!user) throw new NotFoundException("User not found.");
    return view(user);
  }
}
