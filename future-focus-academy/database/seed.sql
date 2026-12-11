-- Starter catalogue from the project brief; confirm current official structures before publication.
INSERT INTO subjects(name,level) VALUES
('English','OL'),('French','OL'),('Mathematics','OL'),('Biology','OL'),('Chemistry','OL'),('Physics','OL'),('History','OL'),('Geography','OL'),('Economics','OL'),('Commerce','OL'),('Accounting','OL'),('Literature','OL'),('Computer Science','OL'),('ICT','OL'),('Citizenship Education','OL'),('Religious Studies','OL'),('Human Biology','OL'),('Additional Mathematics','OL'),('Food and Nutrition','OL'),
('Biology','AL'),('Chemistry','AL'),('Physics','AL'),('Pure Mathematics','AL'),('Further Mathematics','AL'),('Mathematics with Mechanics/Statistics','AL'),('Geology','AL'),('History','AL'),('Geography','AL'),('Economics','AL'),('Literature','AL'),('French','AL'),('Philosophy','AL'),('Accounting','AL'),('Computer Science','AL'),('ICT Paper 1','AL'),('ICT Paper 2','AL'),('ICT Paper 3','AL'),('Religious Studies','AL')
ON CONFLICT(name,level,specialty) DO NOTHING;
-- TVEE specialties are intentionally admin-configurable pending official verification.
