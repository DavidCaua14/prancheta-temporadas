# Login — configuração no Supabase e no Google

Projeto Supabase: `aztfhpcjbilwqiiatfdt` (`https://aztfhpcjbilwqiiatfdt.supabase.co`).

O app já tem login por **e-mail e senha** (`components/auth/LoginScreen.tsx`).
O botão do Google aparece como "Em breve" até a parte 3 abaixo ficar pronta.

---

## 1. Variáveis do site

Local: copie `.env.example` para `.env.local` e preencha.
Na Vercel: **Project → Settings → Environment Variables**, as mesmas duas:

| Nome | Onde achar |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → **Project Settings → API** → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → **Project Settings → API Keys** → chave `sb_publishable_...` |

Nunca coloque a chave `sb_secret_...` (ou `service_role`) no site.

---

## 2. Supabase: e-mail e endereços

### 2.1 Endereços do site
**Authentication → URL Configuration**

- **Site URL:** o endereço de produção, ex.: `https://prancheta-temporadas.vercel.app`
- **Redirect URLs** (uma por linha):
  - `http://localhost:3000/**`
  - `https://SEU-DOMINIO/**`
  - (opcional, previews da Vercel) `https://*-SEU-TIME.vercel.app/**`

### 2.2 Login por e-mail
**Authentication → Sign In / Providers → Email**

- **Enable Email provider:** ligado.
- **Minimum password length:** `8` (o app já exige 8; deixe igual no servidor).
- **Confirm email:** escolha uma opção:
  - **Desligado** — entra direto após criar a conta. Bom para testar agora.
  - **Ligado** — mais seguro, mas **precisa de SMTP próprio** (2.3). O SMTP padrão do Supabase
    só envia para e-mails da equipe do projeto e poucos por hora: jogadores comuns não recebem.

O app já trata os dois casos: com confirmação ligada, mostra "abra o e-mail de confirmação".

### 2.3 SMTP próprio (para confirmação e "esqueci a senha")
Exemplo com **Resend** (plano grátis: 3.000 e-mails/mês, 100/dia):

1. Crie conta em resend.com → **Domains → Add domain** → adicione os registros DNS que ele pedir.
2. **API Keys → Create** → copie a chave.
3. Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
   - Host `smtp.resend.com`, porta `465`, usuário `resend`, senha = a chave do Resend.
   - Remetente: `nao-responda@SEU-DOMINIO`, nome `Prancheta Temporadas`.
4. **Authentication → Emails → Templates**: traduza "Confirm signup" e "Reset password" para português.

---

## 3. Google

### 3.1 Google Cloud
Em console.cloud.google.com:

1. **Criar projeto** → nome "Prancheta Temporadas".
2. Menu **Google Auth Platform** (ou "APIs e serviços → Tela de consentimento OAuth"):
   - **Branding:** nome do app, e-mail de suporte, logo (opcional).
   - **Domínios autorizados:** `supabase.co` e o seu domínio próprio, se tiver.
   - Links de **Política de privacidade** e **Termos** (páginas do site).
   - **Público:** Externo.
   - **Acesso a dados (escopos):** `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
     Só esses: não precisa de verificação do Google.
3. **Clientes → Criar cliente**:
   - Tipo: **Aplicativo da Web**.
   - **Origens JavaScript autorizadas:** `http://localhost:3000` e `https://SEU-DOMINIO`.
   - **URIs de redirecionamento autorizados:**
     `https://aztfhpcjbilwqiiatfdt.supabase.co/auth/v1/callback`
   - Salve e copie o **ID do cliente** e a **Chave secreta do cliente**.
4. **Público → Publicar app** (sair de "Teste"). Em teste, só os e-mails cadastrados como
   testadores conseguem entrar.

### 3.2 Supabase
**Authentication → Sign In / Providers → Google**

- Ligue **Enable Sign in with Google**.
- Cole o **Client ID** e o **Client Secret**.
- Confira que a **Callback URL** mostrada é a mesma do passo 3.1.3.
- Salve.

### 3.3 No app
Avise que está pronto. Falta trocar o botão "Em breve" por:

```ts
await supabase().auth.signInWithOAuth({
  provider: "google",
  options: { redirectTo: `${location.origin}/entrar` },
});
```

Ao voltar do Google, `/entrar` já detecta a sessão e manda para `/tecnico/novo` ou `/carreira`.
O mesmo e-mail usado com senha e com Google vira a mesma conta (Supabase junta pelo e-mail confirmado).
