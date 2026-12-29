-- P-529: Luruskan project_id lead yang salah proyek dibanding unit_interest-nya (andara_rejo_makmur).

UPDATE sales_os.pipeline_leads
SET project_id = 'griya-andara-tegalyoso-klaten'
WHERE tenant_id = 'andara_rejo_makmur'
  AND id IN (
    'f937ea67-4a2b-4d67-a907-a1cf4a1b6c5d', -- Pak Didit (ahlulkarim72@gmail.com) - Griya Andara Tegalyoso
    'b7cb8e69-619a-433b-aeb8-aee4c3498efe'  -- Pak Mamarudin (arendaaji@gmail.com) - Griya Andara Tegalyoso C02
  );

UPDATE sales_os.pipeline_leads
SET project_id = 'green-gumulan-klaten'
WHERE tenant_id = 'andara_rejo_makmur'
  AND id IN (
    'c0d3630b-1266-4414-8250-3186e3f2b5a9', -- Endih (taufikaretno@gmail.com) - Green Gumulan
    '135e682d-e2bd-436a-896d-4dd6cb7865d4', -- Iswahyudie Irawan - Gumulan
    '1851654d-7244-4035-9a8a-77b0b78b3789', -- Hayinako - Gumulan
    '5916d820-994f-4187-abdf-f45ef46243b6'  -- Rustini - Klaten (GUMULAN)
  );

UPDATE sales_os.pipeline_leads
SET project_id = 'puri-alam-gayamprit-klaten'
WHERE tenant_id = 'andara_rejo_makmur'
  AND id = '9600d491-9e57-443b-a1a0-6ba975ceed08'; -- Mita - Gayamprit B.4
