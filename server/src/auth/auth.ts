import {
  CanActivate,
  Controller,
  ExecutionContext,
  Injectable,
  Post,
  Body,
  SetMetadata,
  UnauthorizedException,
  Get,
  Req,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { InjectModel, Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import bcrypt from "bcryptjs";
import type { Request } from "express";
import { Model } from "mongoose";
import { z } from "zod";
import { ZodPipe } from "../common/zod.pipe";

@Schema({ collection: "users", timestamps: true })
export class User {
  @Prop({ type: String, required: true }) name: string;
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true }) email: string;
  @Prop({ type: String, required: true, select: false }) passwordHash: string;
  @Prop({ type: String, default: "admin", enum: ["admin", "agent"] }) role: "admin" | "agent";
}
export const UserSchema = SchemaFactory.createForClass(User);

export const IS_PUBLIC = "isPublic";
/** Marks a route as reachable without a session (login, webhooks, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export interface AuthUser {
  sub: string;
  name: string;
  email: string;
  role: string;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new UnauthorizedException("Sign in to continue.");
    try {
      req.user = await this.jwt.verifyAsync<AuthUser>(token);
      return true;
    } catch {
      throw new UnauthorizedException("Your session expired. Sign in again.");
    }
  }
}

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

@Controller("auth")
export class AuthController {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
  ) {}

  @Public()
  @Post("login")
  async login(@Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>) {
    const user = await this.users.findOne({ email: body.email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password.");
    }
    const payload: AuthUser = { sub: user.id, name: user.name, email: user.email, role: user.role };
    return { token: await this.jwt.signAsync(payload), user: payload };
  }

  @Get("me")
  me(@Req() req: Request & { user: AuthUser }) {
    return req.user;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
