-- P-525: Beri label "(dummy)" di belakang nama akun dummy/seed bawaan agar mudah dibedakan dari akun riil.

UPDATE sales_os.app_users
SET name = CASE
  WHEN name ILIKE '%(dummy)%' THEN name
  ELSE TRIM(name) || ' (dummy)'
END
WHERE LOWER(email) IN (
  'raka@andararejomakmur.co.id',
  'sm@andararejomakmur.co.id',
  'direksi@andararejomakmur.co.id',
  'admin.sales@andararejomakmur.co.id',
  'keuangan@andararejomakmur.co.id',
  'it@andararejomakmur.co.id',
  'marketer@andararejomakmur.co.id',
  'ai.tl@andararejomakmur.co.id',
  'landowner@andararejomakmur.co.id',
  'direksi@developersalesos.com',
  'it.internal@developersalesos.com',
  'bank.staff@bankdemo.example',
  'bank.admin@bankdemo.example',
  'anita.wijaya92@gmail.com',
  'dimas.property.solo@gmail.com',
  'reza.clipper@gmail.com'
);

UPDATE sales_os.pipeline_leads
SET owner_se_name = CASE
  WHEN owner_se_name ILIKE '%(dummy)%' THEN owner_se_name
  ELSE TRIM(owner_se_name) || ' (dummy)'
END
WHERE LOWER(owner_se_email) IN (
  'raka@andararejomakmur.co.id',
  'sm@andararejomakmur.co.id',
  'direksi@andararejomakmur.co.id',
  'admin.sales@andararejomakmur.co.id',
  'keuangan@andararejomakmur.co.id',
  'it@andararejomakmur.co.id',
  'marketer@andararejomakmur.co.id',
  'ai.tl@andararejomakmur.co.id'
);
