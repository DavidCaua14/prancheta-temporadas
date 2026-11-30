# Login — configuração no Supabase e no Google

Projeto Supabase: `aztfhpcjbilwqiiatfdt` (`https://aztfhpcjbilwqiiatfdt.supabase.co`).

Login só com **conta Google**, igual ao Prancheta Online: o botão leva para o Google, sem campo
nem senha. A volta cai em `/auth/callback` (troca o código pela sessão, fluxo PKCE) e segue para
`/tecnico/novo` (primeira vez) ou `/carreira`.

Enquanto a parte 3 não estiver feita, o botão abre uma página do Supabase com
`provider is not enabled`.

---

## 1. Variáveis do site

Opcional: o projeto já vem com URL e chave publicável no código (`lib/supabase/cliente.ts`),
igual ao online. Para trocar de projeto, use `.env.local` (local) ou, na Vercel,
**Project → Settings → Environment Variables**:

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

### 2.2 E-mail
Não é usado pelo app. Pode deixar como está.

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

### 3.3 Testar
Abra `/entrar`, clique em "Criar conta com Google", escolha a conta. Deve voltar para
`/tecnico/novo`. Nada para mudar no código.
