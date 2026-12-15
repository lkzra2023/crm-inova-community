# Guia de uso

[English](user-guide.md) · **Português**

Este guia mostra como uma equipe pequena usa o CRM Inova Community no dia a dia. Para instalar, veja o [README](../README.pt-BR.md).

> Dica: rode o **modo demonstração** (sem banco de dados) e siga o guia clicando. Entre com `admin@example.com` / `demo1234`, ou com a atendente `equipe@example.com` / `demo1234` para ver como fica para a equipe.

## 1. Primeiro acesso: deixe com a cara da empresa

Em **Configurações** (só o administrador vê):

- **Empresa**: nome, cor e moeda. O menu e os botões passam a usar a sua cor. O fuso horário vem do servidor (`APP_TIMEZONE` no `.env`).
- **Etapas do funil**: renomeie, mude a cor e a ordem. Marque qual etapa é de **ganho** e qual é de **perda**: é assim que a tela inicial conta "ganhos no mês" e pede o motivo de quem desistiu.
- **Horário de atendimento**: dias e horas da semana. A agenda só oferece horário livre dentro dele.
- **Equipe**: cadastre quem atende. *Administrador* configura tudo; *atendente* trabalha os contatos.
- **Respostas rápidas**: os textos que a equipe manda sempre (horário, endereço, formas de pagamento). Use `{nome}` para o primeiro nome do contato.
- **WhatsApp**: em **Conversas**, clique em *WhatsApp · Desconectado* e leia o QR code com o celular (precisa do [WAHA](https://github.com/devlikeapro/waha) rodando; veja o README).

## 2. Trazendo os contatos

Três jeitos, e todos caem na primeira etapa do funil:

1. **Sozinhos, pelo WhatsApp**: quem manda mensagem pela primeira vez vira contato.
2. **Planilha**: em **Contatos → Importar CSV**. A primeira linha é o cabeçalho, com as colunas nome, telefone e e-mail. Separador `;` ou `,`. Telefone repetido é ignorado.
3. **À mão**: **Contatos → Novo contato**.

<img src="screenshots/contact.png" alt="Ficha do contato" width="800">

## 3. A ficha do contato

Tudo sobre uma pessoa numa tela só:

- **Etapa, responsável, valor da negociação e etiquetas** do lado esquerdo.
- **Histórico** à direita: anotações, mudanças de etapa, quem assumiu, valor, agendamentos, tarefas e, se quiser, as mensagens.
- **Registre o que aconteceu** no campo do histórico: "liguei, pediu para retornar sexta". Quem pegar o contato amanhã sabe onde parou.
- **Conversar** abre o chat com ele.

## 4. Conversas

<img src="screenshots/chat.png" alt="Conversas" width="800">

- A lista mostra quem respondeu por último no topo e quantas mensagens não lidas.
- Digite **`/`** para escolher uma resposta rápida; o `{nome}` já vem preenchido.
- O menu lateral mostra o número de conversas sem resposta, para nada ficar esquecido.

## 5. Funil

- Cada coluna é uma etapa, com o **total em dinheiro** no topo.
- **Arraste o card** para mudar a etapa. Ao soltar numa etapa de perda, o sistema pede o **motivo** ("achou caro", "comprou em outro lugar") — é isso que mostra onde você está perdendo vendas.
- **Só os meus** filtra os contatos de quem está logado.

## 6. Agenda e tarefas

<img src="screenshots/agenda.png" alt="Agenda" width="800">

- **Agenda**: clique num horário livre para marcar. Depois mude a situação: *confirmado*, *compareceu*, *faltou* ou *cancelado*.
- **Tarefas**: o que precisa ser feito, com prazo e ligado a um contato ("enviar proposta", "ligar sexta"). Tarefas atrasadas aparecem em vermelho e no sino de avisos.

## 7. A rotina de cada dia

1. Abra a **tela inicial**: contatos novos, conversas sem resposta, tarefas atrasadas, ganhos do mês e a agenda de hoje.
2. Responda as **conversas** pendentes.
3. Faça as **tarefas** de hoje e registre no histórico o que aconteceu.
4. **Arraste os cards** que mudaram de situação.
5. No fim do dia, confira se todo contato novo tem **responsável**.

## Atalhos

| Atalho | O que faz |
|---|---|
| `Ctrl` + `K` | Buscar um contato de qualquer tela |
| `/` no chat | Respostas rápidas |
| `Esc` | Fecha menus e janelas |
| Ícone de lua | Modo escuro |
| Menu do usuário | Trocar entre português e inglês |

## Perguntas frequentes

**Preciso pagar alguma coisa?** Não. O projeto é livre (AGPL-3.0). Você só paga o servidor onde instalar, se não usar o seu.

**Os dados ficam onde?** No seu servidor, no seu banco MongoDB. Nada vai para nós.

**Funciona com a API oficial do WhatsApp?** Esta edição usa o WAHA (conexão pelo QR code). A API oficial, automações e IA fazem parte da edição comercial.

**Posso usar em mais de uma empresa?** Cada instalação é uma empresa. Para várias, instale uma vez para cada.

**Achei um erro ou tenho uma ideia.** Abra uma [issue](https://github.com/lkzra2023/crm-inova-community/issues/new/choose) ou converse nas [Discussions](https://github.com/lkzra2023/crm-inova-community/discussions).
