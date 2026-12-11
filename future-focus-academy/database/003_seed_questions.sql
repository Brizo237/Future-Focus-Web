-- Starter GCE-style practice questions (Ordinary Level). Teachers should review and extend them.
INSERT INTO quiz_questions(subject_id,level,topic,prompt,options,correct_index,explanation,difficulty)
SELECT s.id,'OL',v.topic,v.prompt,v.options::jsonb,v.ci,v.expl,v.diff FROM (VALUES
('Mathematics','Algebra','Solve 2x + 6 = 14.','["x = 3", "x = 4", "x = 5", "x = 10"]',1,'2x = 14 - 6 = 8, so x = 4.',1),
('Mathematics','Indices','What is the value of 3^4?','["12", "27", "81", "64"]',2,'3 x 3 x 3 x 3 = 81.',1),
('Mathematics','Mensuration','Using pi = 22/7, what is the area of a circle of radius 7 cm?','["44 cm2", "154 cm2", "308 cm2", "49 cm2"]',1,'Area = pi r^2 = 22/7 x 7 x 7 = 154.',2),
('Physics','Units','What is the SI unit of force?','["Joule", "Watt", "Newton", "Pascal"]',2,'Force is measured in newtons (N).',1),
('Physics','Motion','A car travels 150 km in 3 hours. What is its average speed?','["30 km/h", "45 km/h", "50 km/h", "450 km/h"]',2,'Speed = distance / time = 150 / 3 = 50 km/h.',1),
('Physics','Quantities','Which of these is a vector quantity?','["Mass", "Speed", "Velocity", "Time"]',2,'Velocity has both magnitude and direction.',1),
('Chemistry','Elements','What is the chemical symbol for sodium?','["So", "Na", "S", "Sd"]',1,'Sodium comes from the Latin natrium, symbol Na.',1),
('Chemistry','Acids and bases','What is the pH of a neutral solution at 25 C?','["0", "5", "7", "14"]',2,'Neutral solutions such as pure water have pH 7.',1),
('Chemistry','Reactions','Which gas is produced when zinc reacts with dilute hydrochloric acid?','["Oxygen", "Hydrogen", "Carbon dioxide", "Chlorine"]',1,'Metal + acid gives a salt and hydrogen gas.',2),
('Biology','Cells','Which organelle is the site of photosynthesis?','["Mitochondrion", "Nucleus", "Chloroplast", "Ribosome"]',2,'Chloroplasts contain chlorophyll.',1),
('Biology','Cells','What is the basic unit of life?','["Tissue", "Organ", "Cell", "Atom"]',2,'All living things are made of cells.',1),
('Biology','Blood','Which blood cells help fight infection?','["Red blood cells", "White blood cells", "Platelets", "Plasma"]',1,'White blood cells form part of the immune system.',1),
('Geography','Cameroon','What is the capital city of Cameroon?','["Douala", "Bamenda", "Yaounde", "Garoua"]',2,'Yaounde is the political capital.',1),
('Geography','Cameroon','What is the highest mountain in Cameroon?','["Mount Oku", "Mount Cameroon", "Mount Kupe", "Mount Manengouba"]',1,'Mount Cameroon rises to about 4,040 m.',2),
('Geography','Africa','Which is the longest river in Africa?','["Congo", "Niger", "Nile", "Sanaga"]',2,'The Nile is the longest river in Africa.',1),
('History','Cameroon','In which year did British Southern Cameroons join the Republic of Cameroon (Reunification)?','["1960", "1961", "1972", "1984"]',1,'Reunification took place on 1 October 1961.',2),
('History','Cameroon','Who was the first president of the Republic of Cameroon?','["Paul Biya", "John Ngu Foncha", "Ahmadou Ahidjo", "Um Nyobe"]',2,'Ahmadou Ahidjo led Cameroon from independence in 1960.',2),
('Economics','Demand and supply','According to the law of demand, when price rises (all else equal), quantity demanded:','["Rises", "Falls", "Stays the same", "Doubles"]',1,'Price and quantity demanded move in opposite directions.',1),
('Economics','National income','GDP stands for:','["General Domestic Product", "Gross Domestic Product", "Gross Development Plan", "Great Domestic Production"]',1,'Gross Domestic Product measures total output.',1),
('English','Grammar','Choose the correct sentence.','["She go to school every day.", "She goes to school every day.", "She going to school every day.", "She gone to school every day."]',1,'Third person singular takes -s in the simple present.',1),
('English','Vocabulary','Choose the word closest in meaning to RAPID.','["Slow", "Quick", "Heavy", "Quiet"]',1,'Rapid means quick or fast.',1),
('English','Grammar','What is the plural of child?','["Childs", "Childes", "Children", "Childrens"]',2,'Child has an irregular plural: children.',1),
('Computer Science','Hardware','CPU stands for:','["Central Processing Unit", "Computer Personal Unit", "Central Program Utility", "Control Processing Unit"]',0,'The CPU executes instructions.',1),
('Computer Science','Hardware','Which of these is an output device?','["Keyboard", "Mouse", "Monitor", "Scanner"]',2,'A monitor displays output.',1)
) AS v(subj,topic,prompt,options,ci,expl,diff) JOIN subjects s ON s.name=v.subj AND s.level='OL';
