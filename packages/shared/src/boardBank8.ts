/**
 * Class 8 Mathematics and Science MCQs: ORIGINAL questions written for Learnivo at NCERT level
 * (not NCERT exercise questions and not CBSE questions). Five per chapter, mixed difficulty.
 */
import type { BoardQuestion } from './board';
import { mcq as q } from './boardBankUtil';

export const BOARD_BANK_8: readonly BoardQuestion[] = [
  // ---------------- Mathematics ----------------
  // Squares, cubes and their roots
  q('m8-squares', 1, 'easy', 'Which of these numbers is a perfect square?', ['196', '200', '250', '300'], 0,
    '196 = 14 × 14. 200, 250 and 300 lie between consecutive squares (14² = 196, 15² = 225, 16² = 256, 17² = 289, 18² = 324).'),
  q('m8-squares', 2, 'easy', 'What is the cube root of 2197?', ['11', '12', '13', '17'], 2,
    '13 × 13 × 13 = 169 × 13 = 2197, so ∛2197 = 13. (11³ = 1331 and 12³ = 1728 are too small.)'),
  q('m8-squares', 3, 'medium', 'The square of a whole number can never end in which digit?', ['1', '4', '7', '9'], 2,
    'Squares end only in 0, 1, 4, 5, 6 or 9 (look at the squares of 0 to 9). A number ending in 7 is never a perfect square.'),
  q('m8-squares', 4, 'medium', 'What is the smallest number by which 72 must be multiplied to make it a perfect square?', ['3', '2', '6', '4'], 1,
    '72 = 2 × 2 × 2 × 3 × 3. One 2 is unpaired, so multiply by 2: 144 = 12².'),
  q('m8-squares', 5, 'hard', 'How many non-square whole numbers lie between 15² and 16²?', ['15', '31', '16', '30'], 3,
    'Between n² and (n + 1)² there are 2n numbers. Here n = 15, so 30 numbers (226 to 255).'),

  // Exponents and powers
  q('m8-exponents', 1, 'easy', 'What is the value of 2⁻³?', ['−8', '−6', '1/8', '1/6'], 2,
    'a⁻ⁿ = 1/aⁿ, so 2⁻³ = 1/2³ = 1/8. A negative exponent does not make the number negative.'),
  q('m8-exponents', 2, 'easy', '(3²)³ is equal to', ['3⁵', '3⁶', '3⁸', '9⁵'], 1,
    '(aᵐ)ⁿ = aᵐⁿ, so (3²)³ = 3⁶. Adding the exponents (3⁵) is the common slip.'),
  q('m8-exponents', 3, 'medium', 'Write 0.000045 in standard form.', ['4.5 × 10⁻⁶', '4.5 × 10⁻⁵', '4.5 × 10⁻⁴', '4.5 × 10⁵'], 1,
    'Move the decimal point 5 places to the right to get 4.5, so 0.000045 = 4.5 × 10⁻⁵.'),
  q('m8-exponents', 4, 'medium', 'Simplify (5⁻¹ × 5³) ÷ 5⁻².', ['25', '125', '1/25', '625'], 3,
    '5⁻¹ × 5³ = 5². Then 5² ÷ 5⁻² = 5²⁻⁽⁻²⁾ = 5⁴ = 625.'),
  q('m8-exponents', 5, 'hard', 'If 2ˣ × 2³ = 2⁻², what is x?', ['−5', '−1', '1', '5'], 0,
    'Same base, so add exponents: x + 3 = −2, giving x = −5.'),

  // Number play
  q('m8-numbers', 1, 'easy', 'Which of these numbers is divisible by 9?', ['4582', '4581', '4573', '4591'], 1,
    'A number is divisible by 9 when its digit sum is. 4 + 5 + 8 + 1 = 18 is divisible by 9; the others have digit sum 19.'),
  q('m8-numbers', 2, 'easy', 'A number is divisible by 4 when', ['its last digit is 4', 'its digit sum is divisible by 4', 'the number formed by its last two digits is divisible by 4', 'it is even'], 2,
    '100 is divisible by 4, so only the last two digits matter. 14 ends in 4 but is not divisible by 4; 18 is even but not divisible by 4.'),
  q('m8-numbers', 3, 'medium', 'What is the smallest digit that can replace * in 52*6 to make it divisible by 3?', ['0', '1', '4', '2'], 3,
    '5 + 2 + 6 = 13. The digit sum must be a multiple of 3, so * = 2 (sum 15). 0, 1 and 4 give 13, 14 and 17.'),
  q('m8-numbers', 4, 'medium', 'The sum of any two odd numbers is always', ['even', 'odd', 'a multiple of 4', 'a prime number'], 0,
    'Odd numbers are 2m + 1 and 2n + 1; their sum is 2(m + n + 1), which is even. It need not be a multiple of 4 (1 + 5 = 6).'),
  q('m8-numbers', 5, 'hard', 'A three-digit number abc has a > c. Its reverse cba is subtracted from it. The difference is always divisible by', ['10', '7', '99', '100'], 2,
    '(100a + 10b + c) − (100c + 10b + a) = 99a − 99c = 99(a − c), always a multiple of 99.'),

  // Algebraic expressions and identities
  q('m8-algebra', 1, 'easy', '(a + b)² is equal to', ['a² + b²', 'a² + 2ab + b²', 'a² + ab + b²', '2a + 2b'], 1,
    '(a + b)² = (a + b)(a + b) = a² + ab + ba + b² = a² + 2ab + b². Forgetting the 2ab term is the usual mistake.'),
  q('m8-algebra', 2, 'easy', 'The product of 3x and −4xy is', ['−12x²y', '12x²y', '−7x²y', '−12xy'], 0,
    'Multiply the numbers (3 × −4 = −12) and the variables (x × xy = x²y): −12x²y.'),
  q('m8-algebra', 3, 'medium', 'Using a suitable identity, 103 × 97 equals', ['10009', '9999', '9919', '9991'], 3,
    '103 × 97 = (100 + 3)(100 − 3) = 100² − 3² = 10000 − 9 = 9991.'),
  q('m8-algebra', 4, 'medium', 'Expand (2x − 3)².', ['4x² − 9', '4x² − 6x + 9', '4x² − 12x + 9', '2x² − 12x + 9'], 2,
    '(a − b)² = a² − 2ab + b² with a = 2x, b = 3: 4x² − 12x + 9.'),
  q('m8-algebra', 5, 'hard', 'If x + 1/x = 5, then x² + 1/x² equals', ['25', '23', '27', '24'], 1,
    'Square both sides: x² + 2 + 1/x² = 25, so x² + 1/x² = 23.'),

  // Linear equations in one variable
  q('m8-linear', 1, 'easy', 'Solve 3x + 7 = 22.', ['x = 3', 'x = 5', 'x = 7', 'x = 29/3'], 1,
    '3x = 22 − 7 = 15, so x = 5. (Adding 7 instead of subtracting gives 29/3.)'),
  q('m8-linear', 2, 'easy', 'Which of these is a linear equation in one variable?', ['x² + 1 = 5', 'xy = 6', 'x + y = 4', '2x + 3 = 11'], 3,
    'It has one variable (x) with highest power 1. x² + 1 = 5 is quadratic; the others have two variables.'),
  q('m8-linear', 3, 'medium', 'Solve (x − 4)/3 = 2.', ['x = 10', 'x = 6', 'x = 2', 'x = 14'], 0,
    'Multiply both sides by 3: x − 4 = 6, so x = 10.'),
  q('m8-linear', 4, 'medium', 'The sum of three consecutive integers is 72. What is the largest of them?', ['23', '24', '25', '26'], 2,
    '(n − 1) + n + (n + 1) = 3n = 72, so n = 24 and the integers are 23, 24, 25. The largest is 25.'),
  q('m8-linear', 5, 'hard', 'A mother is 3 times as old as her son. In 12 years she will be twice as old as he will be. How old is the son now?', ['6 years', '24 years', '12 years', '36 years'], 2,
    'Son = s, mother = 3s. 3s + 12 = 2(s + 12) gives s = 12. Check: 36 and 12 now; 48 and 24 in 12 years.'),

  // Ratio, percentages and proportional reasoning
  q('m8-ratio', 1, 'easy', 'What is 25% of 360?', ['72', '90', '80', '100'], 1,
    '25% is one quarter: 360 ÷ 4 = 90.'),
  q('m8-ratio', 2, 'easy', 'Write the ratio 45 : 60 in its simplest form.', ['2 : 3', '4 : 3', '5 : 6', '3 : 4'], 3,
    'The HCF of 45 and 60 is 15: 45 ÷ 15 = 3 and 60 ÷ 15 = 4, so 3 : 4.'),
  q('m8-ratio', 3, 'medium', 'A shirt marked ₹800 is sold at a 15% discount. What is the selling price?', ['₹680', '₹785', '₹720', '₹120'], 0,
    'Discount = 15% of 800 = ₹120. Selling price = 800 − 120 = ₹680. (₹120 is the discount, not the price.)'),
  q('m8-ratio', 4, 'medium', 'If 6 pens cost ₹90, how much do 10 pens cost?', ['₹140', '₹160', '₹150', '₹900'], 2,
    'One pen costs 90 ÷ 6 = ₹15, so 10 pens cost ₹150 (direct proportion).'),
  q('m8-ratio', 5, 'hard', 'A price is first increased by 20% and then the new price is decreased by 20%. Compared with the original price, the final price is', ['the same', '4% more', '2% less', '4% less'], 3,
    'Take ₹100: after +20% it is ₹120; 20% of 120 is 24, so it falls to ₹96, which is 4% less. The second 20% is taken of a larger amount.'),

  // Quadrilaterals
  q('m8-quadrilaterals', 1, 'easy', 'The sum of the interior angles of a quadrilateral is', ['180°', '270°', '360°', '540°'], 2,
    'A diagonal splits a quadrilateral into two triangles: 2 × 180° = 360°.'),
  q('m8-quadrilaterals', 2, 'easy', 'In which quadrilateral are the diagonals always equal AND perpendicular bisectors of each other?', ['Square', 'Rhombus', 'Rectangle', 'Parallelogram'], 0,
    'A rhombus has perpendicular bisecting diagonals and a rectangle has equal bisecting diagonals; only a square has both.'),
  q('m8-quadrilaterals', 3, 'medium', 'One angle of a parallelogram is 70°. What is the angle adjacent to it?', ['70°', '110°', '140°', '20°'], 1,
    'Adjacent angles of a parallelogram are supplementary: 180° − 70° = 110°.'),
  q('m8-quadrilaterals', 4, 'medium', 'The sum of the exterior angles of a convex polygon, one at each vertex, is', ['180°', '540°', 'different for each number of sides', '360°'], 3,
    'Walking once around any convex polygon turns you through one full turn, so the exterior angles always add to 360°.'),
  q('m8-quadrilaterals', 5, 'hard', 'Each interior angle of a regular polygon is 140°. How many sides does it have?', ['7', '8', '9', '10'], 2,
    'Each exterior angle = 180° − 140° = 40°, and the exterior angles add to 360°, so 360 ÷ 40 = 9 sides.'),

  // Baudhayana–Pythagoras theorem
  q('m8-pythagoras', 1, 'easy', 'The two shorter sides of a right triangle are 6 cm and 8 cm. How long is the hypotenuse?', ['10 cm', '14 cm', '12 cm', '48 cm'], 0,
    'Hypotenuse² = 6² + 8² = 36 + 64 = 100, so the hypotenuse is 10 cm. (14 cm just adds the sides.)'),
  q('m8-pythagoras', 2, 'easy', 'Which set of numbers is a Pythagorean triple?', ['(4, 5, 6)', '(5, 12, 13)', '(6, 7, 8)', '(2, 3, 4)'], 1,
    '5² + 12² = 25 + 144 = 169 = 13². None of the other sets satisfies a² + b² = c².'),
  q('m8-pythagoras', 3, 'medium', 'A 13 m ladder leans against a wall and reaches a window 12 m above the ground. How far is the foot of the ladder from the wall?', ['1 m', '7 m', '25 m', '5 m'], 3,
    'The ladder is the hypotenuse: distance² = 13² − 12² = 169 − 144 = 25, so the distance is 5 m.'),
  q('m8-pythagoras', 4, 'medium', 'What is the length of the diagonal of a rectangle 15 cm long and 8 cm wide?', ['23 cm', '13 cm', '17 cm', '19 cm'], 2,
    'Diagonal² = 15² + 8² = 225 + 64 = 289, so the diagonal is 17 cm.'),
  q('m8-pythagoras', 5, 'hard', 'A triangle has sides 7 cm, 24 cm and 25 cm. The triangle is', ['acute-angled', 'right-angled', 'obtuse-angled', 'impossible to draw'], 1,
    '7² + 24² = 49 + 576 = 625 = 25². By the converse of the theorem, the angle opposite 25 cm is a right angle.'),

  // Area and mensuration
  q('m8-area', 1, 'easy', 'A trapezium has parallel sides 10 cm and 6 cm and height 4 cm. What is its area?', ['32 cm²', '64 cm²', '40 cm²', '24 cm²'], 0,
    'Area = ½ × (sum of parallel sides) × height = ½ × 16 × 4 = 32 cm².'),
  q('m8-area', 2, 'easy', 'What is the volume of a cube with edge 5 cm?', ['25 cm³', '150 cm³', '75 cm³', '125 cm³'], 3,
    'Volume = edge³ = 5 × 5 × 5 = 125 cm³. (150 cm² would be its surface area.)'),
  q('m8-area', 3, 'medium', 'Find the total surface area of a cuboid 5 cm × 4 cm × 3 cm.', ['60 cm²', '94 cm²', '47 cm²', '120 cm²'], 1,
    'TSA = 2(lb + bh + hl) = 2(20 + 12 + 15) = 2 × 47 = 94 cm². (60 is the volume in cm³.)'),
  q('m8-area', 4, 'medium', 'The diagonals of a rhombus are 12 cm and 16 cm. What is its area?', ['192 cm²', '48 cm²', '96 cm²', '28 cm²'], 2,
    'Area of a rhombus = ½ × d₁ × d₂ = ½ × 12 × 16 = 96 cm².'),
  q('m8-area', 5, 'hard', 'Find the curved surface area of a cylinder of radius 7 cm and height 10 cm. (Take π = 22/7.)', ['440 cm²', '1540 cm²', '748 cm²', '220 cm²'], 0,
    'CSA = 2πrh = 2 × 22/7 × 7 × 10 = 440 cm². (748 cm² is the total surface area and 1540 is the volume in cm³.)'),

  // ---------------- Science ----------------
  // Microorganisms
  q('s8-micro', 1, 'easy', 'Which microorganism turns milk into curd?', ['Yeast', 'Lactobacillus', 'Rhizobium', 'Plasmodium'], 1,
    'Lactobacillus bacteria multiply in milk and change it into curd. Yeast is used in baking; Rhizobium fixes nitrogen; Plasmodium causes malaria.'),
  q('s8-micro', 2, 'easy', 'Yeast is added to dough because it', ['produces carbon dioxide that makes the dough rise', 'adds vitamin C', 'kills harmful bacteria', 'turns starch into protein'], 0,
    'Yeast respires and releases carbon dioxide gas; the bubbles make the dough rise and soft.'),
  q('s8-micro', 3, 'medium', 'Rhizobium bacteria in the root nodules of pea and bean plants are useful because they', ['make the roots hard', 'produce oxygen at night', 'fix nitrogen from the air into compounds the plant can use', 'cause disease in weeds'], 2,
    'Rhizobium converts atmospheric nitrogen into nitrogen compounds, improving the plant’s supply and the soil’s fertility.'),
  q('s8-micro', 4, 'medium', 'Which disease is caused by a protozoan?', ['Typhoid', 'Polio', 'Chickenpox', 'Malaria'], 3,
    'Malaria is caused by the protozoan Plasmodium (spread by female Anopheles mosquitoes). Typhoid is bacterial; polio and chickenpox are viral.'),
  q('s8-micro', 5, 'hard', 'Which microorganisms can reproduce only inside the living cells of a host?', ['Bacteria', 'Fungi', 'Viruses', 'Algae'], 2,
    'Viruses show no life activity outside a host cell; they multiply only inside living cells.'),

  // Health and disease
  q('s8-health', 1, 'easy', 'Which of these diseases is caused by bacteria?', ['Common cold', 'Tuberculosis', 'Measles', 'Malaria'], 1,
    'Tuberculosis is caused by a bacterium. The common cold and measles are viral; malaria is caused by a protozoan.'),
  q('s8-health', 2, 'easy', 'A vaccine protects us mainly by', ['training the immune system to recognise a germ', 'killing every bacterium in the body', 'replacing lost blood', 'supplying vitamins'], 0,
    'A vaccine contains weakened, killed or partial germs. The body makes a response and remembers it, so a later infection is fought off quickly.'),
  q('s8-health', 3, 'medium', 'Dengue and malaria spread mainly through', ['contaminated water', 'the air when someone sneezes', 'mosquito bites', 'shaking hands'], 2,
    'Both are carried by mosquitoes (Aedes for dengue, Anopheles for malaria), so preventing mosquito breeding and bites prevents them.'),
  q('s8-health', 4, 'medium', 'Antibiotics are useful against', ['viruses that cause the common cold', 'all microbes equally', 'allergies', 'bacterial infections'], 3,
    'Antibiotics kill or stop the growth of bacteria. They do not work against viruses such as the common cold.'),
  q('s8-health', 5, 'hard', 'Why should a prescribed course of antibiotics be completed even after you start feeling better?', ['Leftover tablets expire quickly', 'To stop the surviving bacteria from multiplying and becoming resistant', 'Antibiotics also act as vitamins', 'Stopping early causes a virus infection'], 1,
    'Feeling better does not mean all the bacteria are dead. Stopping early lets the toughest survivors multiply, and the drug may stop working.'),

  // Electricity: magnetic and heating effects
  q('s8-electricity', 1, 'easy', 'Which appliance works on the heating effect of electric current?', ['Electric iron', 'Electric bell', 'Electromagnetic crane', 'Magnetic compass'], 0,
    'The element of an iron gets hot when current flows. A bell and a crane use the magnetic effect; a compass uses no current.'),
  q('s8-electricity', 2, 'easy', 'A fuse wire melts and breaks the circuit when', ['the voltage is too low', 'the circuit is switched off', 'the current goes above a safe limit', 'a bulb fuses'], 2,
    'Too large a current heats the thin fuse wire until it melts, cutting off the current and protecting the wiring.'),
  q('s8-electricity', 3, 'medium', 'Insulated wire is wound around an iron nail and connected to a cell. The nail', ['gets permanently charged', 'becomes a magnet while the current flows', 'starts glowing', 'repels all metals'], 1,
    'Current in the coil produces a magnetic field and the iron core becomes an electromagnet. Switch off the current and most of the magnetism goes.'),
  q('s8-electricity', 4, 'medium', 'Which change makes an electromagnet stronger?', ['Using fewer turns of wire', 'Using a wooden core', 'Reducing the current', 'Increasing the number of turns'], 3,
    'More turns or more current make a stronger field; an iron core (not wood) also strengthens it.'),
  q('s8-electricity', 5, 'hard', 'Why is the heating coil of a room heater made of an alloy such as nichrome rather than copper?', ['It is a better conductor than copper', 'It is magnetic', 'It has high resistance, so it heats up more, and it does not oxidise easily when red hot', 'It is cheaper than copper'], 2,
    'A high-resistance wire produces more heat for the same current, and nichrome does not burn or oxidise quickly at high temperature. Copper is a very good conductor, so it would heat little.'),

  // Force and pressure
  q('s8-force', 1, 'easy', 'Pressure is defined as', ['force × area', 'force acting on unit area', 'mass per unit volume', 'weight × height'], 1,
    'Pressure = force ÷ area on which it acts. Its SI unit is the pascal (N/m²).'),
  q('s8-force', 2, 'easy', 'A force can change all of these EXCEPT', ['the speed of an object', 'the direction of motion', 'the shape of an object', 'the mass of an object'], 3,
    'A force can speed up, slow down, turn or deform an object, but it does not change how much matter (mass) it has.'),
  q('s8-force', 3, 'medium', 'A force of 600 N acts evenly on an area of 2 m². What is the pressure?', ['300 Pa', '1200 Pa', '602 Pa', '0.0033 Pa'], 0,
    'Pressure = force ÷ area = 600 ÷ 2 = 300 N/m² = 300 Pa.'),
  q('s8-force', 4, 'medium', 'A sharp knife cuts better than a blunt one because', ['it is heavier', 'it has more friction', 'its edge has a smaller area, so the same force gives a larger pressure', 'it is magnetic'], 2,
    'Pressure = force ÷ area. A thin edge has a tiny area, so the pressure is large.'),
  q('s8-force', 5, 'hard', 'Water comes out with more force from a hole near the bottom of a tall bottle than from a hole near the top because', ['water is heavier at the top', 'liquid pressure increases with depth', 'air pushes harder near the bottom', 'the lower hole is always wider'], 1,
    'The pressure in a liquid increases with depth, so water at the lower hole is pushed out harder and faster.'),

  // Particulate nature of matter
  q('s8-particles', 1, 'easy', 'In which state are the particles most closely packed?', ['Solid', 'Liquid', 'Gas', 'They are equally packed in all states'], 0,
    'In solids, particles are tightly packed in fixed positions and can only vibrate.'),
  q('s8-particles', 2, 'easy', 'The smell of incense spreads through a whole room because of', ['condensation', 'diffusion', 'sublimation', 'freezing'], 1,
    'Gas particles move randomly and mix with air particles, spreading out: this is diffusion.'),
  q('s8-particles', 3, 'medium', 'Gases can be compressed easily because', ['their particles are very large', 'their particles do not move', 'there is a lot of empty space between their particles', 'they have no mass'], 2,
    'Gas particles are far apart, so pushing them closer together takes little effort.'),
  q('s8-particles', 4, 'medium', 'When a solid is heated until it melts, its particles', ['become smaller', 'lose mass', 'stop moving', 'gain energy and vibrate more until they can move past each other'], 3,
    'Heat gives particles more kinetic energy; at the melting point they overcome some of the attraction holding them in place.'),
  q('s8-particles', 5, 'hard', 'A drop of ink spreads faster in hot water than in cold water because', ['ink particles grow bigger in hot water', 'particles move faster at a higher temperature', 'hot water is denser', 'cold water has no space between its particles'], 1,
    'At a higher temperature the particles have more kinetic energy and move faster, so diffusion is quicker.'),

  // Elements, compounds and mixtures
  q('s8-matter', 1, 'easy', 'Which of these is an element?', ['Copper', 'Water', 'Common salt', 'Air'], 0,
    'Copper is made of only one kind of atom. Water and salt are compounds; air is a mixture.'),
  q('s8-matter', 2, 'easy', 'Which of these is a mixture?', ['Carbon dioxide', 'Iron', 'Air', 'Sodium chloride'], 2,
    'Air is a mixture of gases (nitrogen, oxygen, argon, carbon dioxide and others) in no fixed ratio.'),
  q('s8-matter', 3, 'medium', 'A compound differs from a mixture because in a compound', ['the parts keep their own properties', 'the elements are joined in a fixed ratio by mass', 'the parts can be separated with a magnet', 'the composition can be anything'], 1,
    'In a compound, elements combine chemically in a fixed proportion and the compound has new properties.'),
  q('s8-matter', 4, 'medium', 'Iron filings mixed with sulfur can be separated with a magnet, but iron sulfide cannot. This shows that iron sulfide is', ['a mixture', 'an element', 'a solution', 'a compound with new properties'], 3,
    'When iron and sulfur react, a new substance forms. Iron sulfide is not magnetic like iron, so it is a compound.'),
  q('s8-matter', 5, 'hard', 'Which substance can be broken into simpler substances only by a chemical reaction?', ['A compound such as water', 'An element such as oxygen', 'A mixture such as sand and salt', 'A solution such as sugar in water'], 0,
    'Water can be split into hydrogen and oxygen only chemically (e.g. by electrolysis). Mixtures separate physically; elements cannot be split into simpler substances.'),

  // Solutes, solvents and solutions
  q('s8-solutions', 1, 'easy', 'In salt water, the salt is the', ['solvent', 'solute', 'suspension', 'precipitate'], 1,
    'The substance that dissolves (salt) is the solute; the one it dissolves in (water) is the solvent.'),
  q('s8-solutions', 2, 'easy', 'A saturated solution is one that', ['contains only solvent', 'is always coloured', 'boils at room temperature', 'cannot dissolve any more solute at that temperature'], 3,
    'At a given temperature, a saturated solution already holds the most solute it can.'),
  q('s8-solutions', 3, 'medium', 'Heating water usually lets it dissolve', ['less of a solid such as sugar', 'no solid at all', 'more of a solid such as sugar', 'only gases'], 2,
    'For most solids, solubility increases with temperature. (Gases do the opposite: they dissolve less in warm water.)'),
  q('s8-solutions', 4, 'medium', 'Fish can live under water because', ['water contains dissolved oxygen', 'fish do not need oxygen', 'water is made of hydrogen', 'fish breathe only at the surface'], 0,
    'Oxygen from the air dissolves in water; fish take it in through their gills.'),
  q('s8-solutions', 5, 'hard', '20 g of sugar is dissolved in 180 g of water. What is the mass percentage of sugar in the solution?', ['11.1%', '20%', '10%', '18%'], 2,
    'Mass of solution = 20 + 180 = 200 g. Mass % = 20/200 × 100 = 10%. (Dividing by the water alone gives 11.1%.)'),

  // Light: mirrors and lenses
  q('s8-light', 1, 'easy', 'The image formed by a plane mirror is', ['real and inverted', 'virtual, erect and the same size as the object', 'virtual and magnified', 'real and smaller'], 1,
    'A plane mirror gives a virtual, upright image of the same size, as far behind the mirror as the object is in front.'),
  q('s8-light', 2, 'easy', 'A ray strikes a plane mirror with an angle of incidence of 35°. What is the angle of reflection?', ['55°', '70°', '35°', '145°'], 2,
    'The angle of reflection always equals the angle of incidence (both measured from the normal): 35°.'),
  q('s8-light', 3, 'medium', 'Which mirror is used as a rear-view mirror in vehicles?', ['Concave mirror', 'Convex mirror', 'Plane mirror', 'A glass slab'], 1,
    'A convex mirror gives an upright, smaller image of a wide area behind the vehicle.'),
  q('s8-light', 4, 'medium', 'A lens that is thicker in the middle than at the edges', ['is a convex lens and converges light', 'is a concave lens and spreads light out', 'cannot form any image', 'forms only virtual images'], 0,
    'Thicker in the middle means convex: it bends parallel rays to meet at a focus.'),
  q('s8-light', 5, 'hard', 'The word AMBULANCE is painted in mirror writing on the front of ambulances because', ['it looks modern', 'it reflects more light', 'it is required on every vehicle', 'drivers ahead see it in their mirrors laterally inverted, so it reads correctly'], 3,
    'A plane mirror swaps left and right (lateral inversion). Mirror writing is flipped back and reads normally in a rear-view mirror.'),

  // Keeping time with the sky
  q('s8-sky', 1, 'easy', 'The Moon shows phases because', ['Earth’s shadow covers part of it every night', 'we see different parts of its sunlit half as it goes around Earth', 'the Moon makes its own light, which changes', 'clouds hide parts of it'], 1,
    'Half of the Moon is always lit by the Sun. As the Moon orbits Earth, we see more or less of that lit half. Earth’s shadow causes only lunar eclipses.'),
  q('s8-sky', 2, 'easy', 'The time from one full moon to the next is about', ['7 days', '15 days', '29.5 days', '365 days'], 2,
    'A lunar month (one complete cycle of phases) is about 29.5 days.'),
  q('s8-sky', 3, 'medium', 'One day is the time Earth takes to', ['rotate once on its axis', 'go once around the Sun', 'go once around the Moon', 'change seasons'], 0,
    'Day and night come from Earth spinning on its axis once in about 24 hours. One trip around the Sun takes a year.'),
  q('s8-sky', 4, 'medium', 'Lunisolar calendars add an extra month every few years because', ['the Moon is slowing down', 'Earth has 13 months', 'to match the length of a day', '12 lunar months are about 11 days shorter than a solar year'], 3,
    '12 × 29.5 ≈ 354 days, about 11 days short of 365. An extra month every two or three years keeps festivals in their seasons.'),
  q('s8-sky', 5, 'hard', 'The Sun appears to rise in the east and set in the west because', ['the Sun moves around Earth from east to west', 'Earth goes around the Sun once a year', 'Earth rotates on its axis from west to east', 'the Moon pulls the Sun across the sky'], 2,
    'Earth spins from west to east, so the Sun (and stars) appear to move the opposite way, from east to west.'),
];
