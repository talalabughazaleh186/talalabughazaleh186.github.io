# ABOUT THE PROJECT
- UBFalcons is the first Formula Student team at the University of Birmingham Dubai. More than 50 students work in 9 small teams (for example chassis, vehicle dynamics, electronics, drivetrain, software, manufacturing).
- The team is making a small electric race car that drives itself. Nobody sits in it.
- Formula Student is a contest where student teams design, build and race their own small race car. The event is Formula Student UK at Silverstone in July 2027. This car is for the class where teams bring their own self-driving car. The team also takes part with software on a shared car.
- The car on this page is a design on a computer. It is called draft 4. It is not built yet.
- According to the latest updates from the team, the car will use the Team B frame. That is the frame shown on this page. (Team B is one of the groups in the chassis team that drew a frame.)
- Plan: the design is frozen on 31 January 2027, building starts on 1 February, the car should roll on its own wheels by 15 April, and it leaves Dubai on 1 June 2027. Dates can change.
- The frame was drawn in Autodesk Fusion. This page shows the same shapes as a 3D web page.
- How this draft was made: some numbers from other parts of the car were not ready, so good first numbers were chosen to keep going. They can change when the team picks the real parts.

# WHAT IS DECIDED AND WHAT IS NOT
- Designed and checked: the frame, the places where things bolt on, and the wheel and suspension points.
- Picked by the team: the motor and the motor controller.
- First numbers, can still change: tyre make, dampers, springs, chain gears, brakes, battery, computer, steering motor, cable path.
- On this page some parts are only stand-ins to show the size and place: hub, wheel carrier shape, brake unit, back axle, drive shafts, low voltage box, computer, steering motor, cables.
- The body on this page (nose, covers on top, side panels) is a first idea, made for this page. The team has not designed the real body yet, so the shape, the colours and the material can change. No car number has been picked.
- Not on the model: most of the wiring.
- Colours of the body: white, a red stripe that starts at the nose, a blue stripe above it, dark blue below and at the tail, the team name on both sides, the falcon badge on the nose. Red, blue and white are the team colours.
- Colours under the body: the frame is red and some parts are blue because red and blue are the team colours. The hoop is dark blue. The two take-out tubes are blue so they are easy to find. Orange (battery lid and power cables) means strong power, be careful. The real car can get other colours.

# SIZE AND WEIGHT
- Front axle to back axle (wheelbase): 1,530 mm. Between wheel centres left to right (track): 1,220 mm. Full width: 1,395 mm. Frame length: 2,043 mm. Highest point of the frame: 1,000 mm. Gap under the car: 52 mm, and 51 mm with the body on. The body is about 2,400 mm long.
- Weight used for the design: 170 kg. The parts list adds up to about 158 kg, so there is some room. Frame: 29.8 kg, plus about 4.3 kg of plates and brackets. Battery about 22 kg. Motor 10.9 kg, its aluminium holder about 3 kg. The whole body about 6 kg (guess). Four wheels with tyres about 26 kg (guess).
- About half of the weight sits on the front wheels (50 percent).

# THE FRAME
- 85 straight steel tubes and one bent main hoop, 40.7 metres of tube in total, welded together. It is called a space frame.
- Two tubes on top are bolted, not welded (blue on the model). Take them off and the battery and the motor lift out from the top.
- Tubes, outside width x wall in mm. Main hoop, the most loaded posts and some top rails: 25.4 x 2.4. Long rails and cross tubes: 25.4 x 1.2. Front ring and hoop braces: 25.4 x 1.65. Diagonals: 19.05 x 1.0. First two floor diagonals: 19.05 x 2.4. Bolted tubes and hoop diagonal: 19.05 x 1.2.
- Stiffness against twisting: about 9,440 N m per degree in the team's own check, 8,830 in ANSYS. Without the two bolted tubes about 4,860. The older draft 2 had about 9,030.
- Mounts: two flat 6 mm steel plates round a post, with an 8 mm (M8) bolt. Rocker and damper brackets are 4 mm steel.
- The kind of steel is not final. It depends on what can be bought in the UAE.
- The frame was tested on the computer first and changed where it was too weak. What changed from draft 2 to draft 3: battery and motor bolts moved to stronger places, thicker posts, thicker first floor diagonals, a small V brace for the battery, smaller 10 inch wheels (13 inch before), new suspension points. It got 3.6 kg heavier.
- What changed from draft 3 to draft 4: the new motor (heavier than the old one), a new aluminium holder for it, four new steel brackets in the floor corners round the motor, a new motor controller, new chain gears and a narrower chain guard. The steel tubes are exactly the same as in draft 3.

# STRENGTH TESTS (computer tests, numbers in MPa, the limit is 120)
- MPa says how hard the steel is pushed inside. The limit 120 is the strength of welded steel (180) divided by 1.5, to be safe.
- ANSYS (Mechanical APDL) is the main check: 12 tests, and the frame passes all of them. The highest is 111. Autodesk Fusion is the second check. The team also has its own check of the whole car with 38 cases, highest 96.
- Highest numbers, ANSYS / Fusion: hit a big bump 61 / 66. Emergency stop 97 / 93. Brake and turn 55 / 54. Fast corner 13 / 13. Battery pushed sideways in a crash 102 / 106. Battery pushed forward in a crash 88 / 113. Motor pushed sideways in a crash 111 / 109. Motor pushed forward in a crash 104 / 103. Twist 34 / 59.
- The highest number in ANSYS is the motor pushed sideways in a crash, at the bolts that hold it: 111, with a limit of 120. Without a crash, the highest is 97, in an emergency stop.
- The crash tests push the battery or the motor with 40 times its own weight. That number is the team's own choice. The rules for this class give no number.
- The battery mounts failed in draft 2: 399, far over 120. Draft 3 fixed them, and now the same test gives 106.
- Why two programs do not give the same number: they cut the frame into small pieces in different ways. If both say the same story, the result is easier to trust.
- Honest note for experts: in the very sharp inside corners the ANSYS solid model shows single points up to 176, because the model has no rounded weld there. One to three millimetres away it is below 120. In one more test (battery pushed sideways, frame held at its ends) Fusion shows one single point at 127 with the normal mesh. With a finer mesh that point is gone, and another single point shows 122. ANSYS gives 92 for this test.
- The aluminium holder of the motor was tested on its own, in the team's own program: highest 127, limit 167 for bolted aluminium.
- Buckling (thin tubes bending away): the lowest safety factor is 8.5. First natural frequency about 96 Hz.
- In the "Strength" view the frame is coloured by how hard the steel is pushed. Blue means hardly at all. Then come green, yellow and orange. Red would be at the limit of 120. The black arrows show where the push comes from. The small ring marks the place with the highest number. The bending is drawn much bigger than it really is.
- These are computer tests. The real frame still has to be built and tested.

# THE BODY
- 10 thin panels: nose, front cover, battery cover, rear cover and three side panels on each side. The covers on top lift straight off. The battery cover comes off by itself, so the team can reach the battery fast.
- What the body is for: it keeps stones and water away from the battery, the motor and the wires, nobody can touch the chain, and it shows the team colours. It has no wings and does not push the car down, because the rules do not allow that.
- What it was drawn to fit: a round nose (at least 38 mm, the rules ask for it), nothing close in front of or behind the tyres, openings for the wheel arms, the rockers, the drive shafts and the hoop, also when the wheels move or steer.
- To see inside on this page, press "Take the body off" (under "Look around"). Press it again to put the body back on.
- What the panels are made of is not decided. Small race cars often use glass fibre or carbon fibre.

# WHEELS, SUSPENSION, STEERING, BRAKES
- Tyres 18.0 x 6.0-10 (457 mm tall, about 175 mm wide) on 10 inch wheels.
- Double wishbone suspension: two V shaped arms on every wheel, pushrods, rockers and dampers inside the car. Wheel travel 30 mm up and 30 mm down.
- Dampers 250 x 75 mm, the size used on mountain bikes. Springs about 15 to 19 N per mm (first guess). The damper moves about 0.75 mm for every 1 mm of the wheel.
- For experts: camber change under 0.75 degrees, toe change under 0.05 degrees over the full travel, roll centre 32 mm front and 46 mm rear, kingpin angle 6 degrees, caster 5 degrees, scrub radius 28 mm.
- Steering: a ready-made rack for student race cars, moved by an electric motor. It slides 36 mm each way. The inside wheel turns 28.7 degrees, the outside wheel 20.5 degrees. That is enough for the tightest corner, a hairpin 9 metres wide.
- Brakes: 180 mm discs inside the wheels. An emergency brake must work by itself: at least 10 m/s2, and it must react in less than 0.2 seconds.

# MOTOR, CHAIN, BATTERY, POWER
- One electric motor drives the two back wheels with a chain. The team picked the ME0909: a 48 volt motor with brushes, cooled by air, 10.9 kg, 175 mm wide and 160 mm long. It gives up to 7 kW for 30 seconds (about 9 horsepower) and about 4 kW all the time. The motor controller is an Alltrax SR-48300, 1.5 kg. Older drafts had a smaller motor.
- The motor lies across the car behind the battery. Its front is bolted to a 10 mm aluminium plate that stands on two hollow aluminium beams (40 x 25 x 4 mm), with a thin sheet below. All of it is bolted together, not welded, because welding makes aluminium weaker.
- Chain gears with 15 and 72 teeth, so the wheels turn 4.8 times slower than the motor (first guess). Steel chain guard, 2 mm thick and 40 mm wide.
- Battery in the plan: 16 LFP cells in a row, 51.2 volts, about 2.56 kWh, about 22 kg, box 300 x 520 x 220 mm. It comes out from the top.
- With the motor working hard all the time (4.3 kW) the battery lasts about 35 minutes. Normal driving uses less. Not tested yet.
- Top speed and acceleration are not tested yet. Do not give a number.

# HOW IT DRIVES ITSELF
- The road is marked with cones: blue on the left, yellow on the right, orange at the start and finish.
- The steps: 1. The camera finds the cones. 2. The computer works out where the car is. 3. It plans a path between the cones. 4. It tells the steering, the motor and the brakes what to do. 5. It stops safely.
- Camera: a stereo camera (two lenses, ZED 2i in the plan) on the hoop, 0.96 m above the road, looking 15 degrees down. Computer: about the size of an NVIDIA Jetson AGX Orin, not picked yet.
- A person can stop the car from far away with a remote. The emergency brake can stop it by itself.
- Status lights: steady yellow means ready, flashing yellow means driving itself, flashing blue means emergency stop, steady blue means finished. Power light under the top of the hoop: green means motor power is off, flashing red means it is on.

# RULES (Formula Student UK, self-driving car class 2027)
- The design was checked against these: battery and motor voltage at most 60 volts, wheel travel at least 50 mm (here 60), gap under the car at least 30 mm (here 52), wheelbase at least 1,400 mm (here 1,530), width at least 1,200 mm (here 1,395), main structure at most 1,200 mm high (here 1,000) and behind the middle of the car, at least 5 mm between the brake parts and the wheel, a 2 mm steel chain guard at least 3 times as wide as the chain. No wings that push the car down.

# WHAT THIS PAGE CAN DO
- Look around: drag to turn, press a part to read about it, take the body off or put it on. Drive: opens the driving game (see the next part). Take apart: pull the car apart with a slider. Strength: see the ANSYS results in colour, with the bending shown much bigger than real. "Show me around" is a short tour. "All parts" is a list of every part.

# THE DRIVING GAME (the Drive button)
- Drive opens a game called Campus Drive. The car drives on the campus of the University of Birmingham Dubai and on the streets around it (Dubai International Academic City).
- It is a game, made for fun and to show how a self-driving race car works. It is not the team's real driving software.
- What you can do in it. Trackdrive: the car drives itself for 3 laps between cones, through the campus. You only press GO, and you can press the emergency stop. The first lap is slow because the car is still finding the cones. Acceleration: it drives itself 75 metres in a straight line. Brake test: it speeds up to 40 km/h and you press the emergency stop. Race the AI: you drive by remote against the car driving itself. Free roam: you drive by remote around the area.
- Keys: G or Enter is GO. Space is the emergency stop. W A S D or the arrow keys drive the car by remote. To go backwards: stop, then keep holding S or the down arrow (on a phone the brake pedal). C changes the camera. R puts the car back on the road. X is fast-forward. T changes the time of day. Esc pauses. F is full screen. On a phone there are buttons on the screen. Click the game first, so the keys work.
- The game shows what the car's own camera sees, with a box round every cone it found, and the path it plans.
- The roads and the building outlines in the game are real, from OpenStreetMap. The cone track and the lap through the building are made up for the game.
- The car in the game is the same car as the one under "Look around", with its body on. Speeds and times in the game are game numbers, not test results of the real car.
- Driving backwards works in Race the AI and in Free roam, at walking speed (about 10 km/h). The missions where the car drives itself never go backwards. It is only in the game: the real car will not drive backwards with its motor, because the rules do not allow it.
- If the game is slow, open Settings in the game and pick a lower Quality.
