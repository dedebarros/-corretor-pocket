# Corretor Pocket V2

## O que mudou
A V2 deixa de ser apenas um bloco de registros e passa a ter memória operacional.

### Incluído
- Cadastro consolidado de clientes
- Perfil de busca, orçamento, regiões, preferências e objeções
- Status comercial do lead
- Histórico por cliente
- Tarefas e próxima ação
- Visão de atrasadas / abertas / concluídas
- Agenda de visitas
- Pós-visita estruturado
- Nível de interesse
- Possibilidade e valor de proposta
- WhatsApp e ligação
- Abrir endereço no Google Maps
- Backup JSON
- Restauração de backup JSON
- IndexedDB local-first
- PWA offline
- Sincronização opcional em nuvem via Supabase
- Sincronização automática ao voltar a ficar online

## Filosofia
Tudo continua funcionando sem nuvem. A nuvem funciona como sincronização e cópia remota, não como dependência de uso diário.

## Como testar localmente
Navegadores exigem HTTP/HTTPS para Service Worker. Na pasta do projeto:

```bash
python3 -m http.server 8080
```

Depois abra:
`http://localhost:8080`

No celular, hospede a pasta em HTTPS (Netlify, Vercel, GitHub Pages ou servidor próprio).

## Como ativar a nuvem
1. Crie um projeto gratuito no Supabase.
2. Execute `supabase_setup.sql` no SQL Editor.
3. Em Authentication, crie seu usuário com e-mail e senha.
4. Copie:
   - Project URL
   - anon/public key
5. No Corretor Pocket: Configurações > Sincronização em nuvem.
6. Informe URL, anon key, e-mail e senha.
7. Clique em "Entrar e sincronizar".

### Segurança
A tabela usa Row Level Security (RLS). Cada usuário autenticado só pode ler e alterar os próprios registros.

## Observação da V2
Conflitos de sincronização são resolvidos pelo registro com `updatedAt` mais recente. Para uso de equipe/multiusuário, auditoria e permissões, seria recomendada uma arquitetura de V3.
