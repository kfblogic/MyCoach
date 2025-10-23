import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://udarzatkwekcxrzekbkn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkYXJ6YXRrd2VrY3hyemVrYmtuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjExMjQyMzMsImV4cCI6MjA3NjcwMDIzM30.nNaZefDwF1CcZHHBEYcoI_QJyBd4p8ZbiSP98fTjoco";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
