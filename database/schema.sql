CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title TEXT NOT NULL DEFAULT 'LUGHA QUEST 2026',
  subtitle TEXT NOT NULL DEFAULT 'Arabic Language Day Competition',
  accent_color TEXT NOT NULL DEFAULT '#d7a84b',
  competition_code TEXT NOT NULL DEFAULT 'LQ2026',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Active','Closed')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS questions (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('Sub Junior','Junior','Senior')),
  question TEXT NOT NULL,
  options JSONB NOT NULL,
  answer INTEGER NOT NULL CHECK (answer BETWEEN 0 AND 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS participants (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  institution TEXT NOT NULL,
  category TEXT NOT NULL,
  competition_code TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  score INTEGER,
  total INTEGER
);
CREATE INDEX IF NOT EXISTS participants_category_idx ON participants(category);
CREATE INDEX IF NOT EXISTS questions_category_idx ON questions(category);

-- Starter questions (5 per category). Replace or expand these before the event.
INSERT INTO questions(category,question,options,answer) VALUES
('Sub Junior','What is the Arabic word for “book”?','["قَلَمٌ","كِتَابٌ","بَيْتٌ","مَاءٌ"]',1),
('Sub Junior','Which letter is the first letter of the Arabic alphabet?','["ب","ت","ا","ث"]',2),
('Sub Junior','What is the meaning of مَدْرَسَةٌ?','["School","House","Pen","Teacher"]',0),
('Sub Junior','Choose the Arabic word for “peace”.','["سَلَامٌ","عِلْمٌ","نُورٌ","قَمَرٌ"]',0),
('Sub Junior','How do you say “one” in Arabic?','["اثنان","ثلاثة","واحد","أربعة"]',2),
('Junior','What is the plural of كِتَابٌ?','["كُتُبٌ","كَاتِبٌ","مَكْتَبٌ","كِتَابَانِ"]',0),
('Junior','Which word means “knowledge”?','["حَقِيبَةٌ","عِلْمٌ","شَجَرَةٌ","سَيَّارَةٌ"]',1),
('Junior','Choose the correct Arabic for “the student”.','["الطَّالِبُ","طَالِبَةٌ","مُعَلِّمٌ","مَدِينَةٌ"]',0),
('Junior','What is the opposite of كَبِيرٌ?','["طَوِيلٌ","صَغِيرٌ","جَمِيلٌ","قَرِيبٌ"]',1),
('Junior','Which one is a feminine noun?','["قَلَمٌ","كِتَابٌ","مَدْرَسَةٌ","بَابٌ"]',2),
('Senior','In إِنَّ الطَّالِبَ مُجْتَهِدٌ, what is the grammatical role of الطَّالِبَ?','["اسم إنَّ","خبر إنَّ","فاعل","مفعول به"]',0),
('Senior','Which form is اسم الفاعل from كَتَبَ?','["مَكْتُوبٌ","كَاتِبٌ","كِتَابَةٌ","مَكْتَبٌ"]',1),
('Senior','What is the جمع تكسير of رَجُلٌ?','["رَجُلَاتٌ","رِجَالٌ","رَجُلُونَ","رَجْلَانِ"]',1),
('Senior','Which particle usually makes the مضارع verb منصوب?','["لَمْ","لَنْ","لَمَّا","لا الناهية"]',1),
('Senior','In the phrase كَانَ الجَوُّ جَمِيلًا, جَمِيلًا is:','["اسم كان","خبر كان","فاعل","نعت مجرور"]',1);
