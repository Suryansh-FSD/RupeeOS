-- Grant table CRUD privileges to authenticated role (RLS enforces per-user isolation)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.categories,
  public.transactions,
  public.budgets
TO authenticated;

-- Revoke public/RPC execute access on internal trigger functions (triggers still execute them)
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
