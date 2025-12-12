/*
  # Sửa RLS policies - đảm bảo hoạt động với anon key

  ## Tổng quan
  Disable và enable lại RLS để đảm bảo policies được áp dụng đúng
  
  ## Thay đổi
  - Disable RLS tạm thời
  - Xóa tất cả policies cũ
  - Tạo lại policies mới với cấu hình đơn giản hơn
  - Enable lại RLS
*/

-- Temporarily disable RLS
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE shipments DISABLE ROW LEVEL SECURITY;
ALTER TABLE work_orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE expense_types DISABLE ROW LEVEL SECURITY;
ALTER TABLE items DISABLE ROW LEVEL SECURITY;
ALTER TABLE invoices DISABLE ROW LEVEL SECURITY;

-- Drop all existing policies
DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r.policyname, r.tablename);
    END LOOP;
END $$;

-- Re-enable RLS
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- Create simple policies that allow all operations
CREATE POLICY "Enable all for customers" ON customers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for shipments" ON shipments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for work_orders" ON work_orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for expense_types" ON expense_types FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for items" ON items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all for invoices" ON invoices FOR ALL USING (true) WITH CHECK (true);

-- Storage policies
DROP POLICY IF EXISTS "Anyone can upload invoices" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view invoices" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update invoices" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete invoices" ON storage.objects;

CREATE POLICY "Enable all for storage" ON storage.objects FOR ALL USING (bucket_id = 'invoices') WITH CHECK (bucket_id = 'invoices');