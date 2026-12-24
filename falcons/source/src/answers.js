// Quick answers from the car notes. Used when the AI is not switched on or cannot be reached.
import { PARTS, ORDER } from './parts.js';
const FAQ = [
  [/\b(hi|hello|hey|salam|marhaba)\b/, 'Hi! Press a part of the car, or ask me something about it.'],
  [/\bthank/, 'You are welcome.'],
  [/team b|(which|what) frame|frame.*\b(using|use|pick|choose|chose|decid)/, 'According to the latest updates from the team, the car will use the Team B frame. That is the frame you see here.', 'rails'],
  [/\bwho\b|\bteam\b|ubfalcons|falcons|university/, 'UBFalcons. It is the first Formula Student team at the University of Birmingham Dubai, with more than 50 students.'],
  [/formula student|competition|silverstone|\brace\b.*\b(when|where)|\b(when|where)\b.*\brace\b|event/, 'Formula Student is a contest where student teams design, build and race their own small race car. Our event is in July 2027 at Silverstone, UK, in the class for cars that drive themselves.'],
  [/\bbuilt\b|finished|ready|real car|exist|\bdone\b|when/, 'Not built yet. This is the design, draft 4. The plan is to freeze the design at the end of January 2027 and start building in February.'],
  [/drive[s]? itself|self.?driv|autonom|driver|\bai\b|software|think|decide/, PARTS.computer.a + ' Nobody sits in it.', 'computer'],
  [/\brevers|\bbackwards?\b|\bback up\b|go back\b/, 'Yes, in the game. Stop the car, then keep holding S or the down arrow. On a phone, hold the brake. It works in Race the AI and Free roam. The real car will not do this, because the rules do not allow it.'],
  [/\bkeys?\b|keyboard|controls?\b|which buttons?/, 'In the game: G or Enter is GO. Space is the emergency stop. W A S D or the arrow keys drive the car by remote. Hold S when the car stands still to go backwards. C changes the camera. Esc pauses. Click the game first, so the keys work.'],
  [/campus|real (place|map|road)|academic city|\bmap\b/, 'The roads and the building outlines in the game are real. They come from a map of the University of Birmingham Dubai and the streets around it. The cone track is made up for the game.'],
  [/\bgame\b|\bplay|trackdrive|free roam|race the ai|brake test|\bmission|(can|do|could) (i|we|you) drive|drive (it|the car|this)\b/, 'Press "Drive" at the bottom. A game opens where the car drives on our campus. In Trackdrive it drives itself and you only press GO. In Free roam you drive it by remote.'],
  [/cost|price|money|expensive|cheap|sponsor|\bbuy\b|sell/, 'I have no price info here. Please ask the UBFalcons team.'],
  [/how long.*(battery|last|run|drive)|battery.*(last|life)|range/, PARTS.battery.a, 'battery'],
  [/how fast|top speed|\bspeed\b|km\/?h|mph/, PARTS.motor.a, 'motor'],
  [/draft|version|\bchanged?\b|before|\bolder\b|\bfix/, 'Draft 4 has the new motor, with a new holder, a new motor controller and new chain gears. The steel tubes stayed the same, and the frame passes the tests again. Before that, draft 3 fixed the battery mounts, which were too weak in draft 2.', 'motor'],
  [/ansys|fusion|two programs|simulation|software test/, 'ANSYS is the main check, and the frame passes all 12 tests there. Fusion is the second check. Checking twice makes the result easier to trust.'],
  [/\b120\b|safety factor|mpa/, 'Welded steel can take about 180 MPa. We divide by 1.5 to be safe, so the limit is 120.'],
  [/crash|\bsafe\b|strong|strength|stress|\bbreak|\btest|\bfea\b|limit|\bpass/, 'It passes every test in ANSYS. The highest number is 111 and the limit is 120. Press "Strength" at the bottom to see the tests.'],
  [/weigh|weight|heavy|\bkg\b|mass/, 'We design for 170 kg. The parts list adds up to about 158 kg. The frame alone is 29.8 kg.'],
  [/how (big|long|wide|tall|high)|\bsize|dimension|wheelbase|length|width|height/, 'The frame is about 2 metres long. The wheels are 1,530 mm apart front to back and 1,220 mm side to side. The highest point is 1,000 mm.'],
  [/steel|material|made (of|from)|metal/, 'The frame is made of steel tubes. The flat plates are aluminium.', 'rails'],
  [/(body|panels?|nose|colou?rs?|paint)\b.*(final|decided|real one|last one)|final.*(body|panels?|colou?rs?)/, 'No. The body is a first idea. The team has not designed the real body yet, so the shape and the colours can change.', 'side_panel'],
  [/(take|lift|get|remove).*\b(body|panels?|covers?)\b|\b(body|panels?|covers?)\b.*\b(off|on|away)\b|see inside|under the body/, 'Press "Take the body off" at the bottom, under "Look around". Press it again to put the body back on.', 'side_panel'],
  [/colou?rs?\b|\bpaint|stripe|livery/, 'White, red and blue are the team colours. This paint is a first idea and can still change.', 'side_panel'],
  [/wings?\b|spoiler|aero|downforce|air push/, 'There are no wings. The rules for this class do not allow parts that push the car down with air.', 'side_panel'],
  [/fibre|fiber|plastic|(body|panels?).*made/, PARTS.side_panel.a, 'side_panel'],
  [/emergency|stop the car|remote|\bkill/, PARTS.radio.a, 'radio'],
  [/volt/, 'The battery is 51.2 volts. The rules allow 60 volts at most.', 'battery'],
  [/(take|lift|get|pull).*out|remove|swap|change the battery/, PARTS.removable.a, 'removable'],
  [/front (or|and) rear|(front|rear|back|four|4) ?wheel drive/, PARTS.axle.a, 'axle'],
  [/lights?\b|lamps?\b/, PARTS.status.a, 'status'],
  [/bounc|\bbumps?\b|suspension/, PARTS.low_arm.a, 'damper'],
  [/\bsteer|\bturn/, PARTS.rack.a, 'rack'],
  [/slow down|brakes?\b/, PARTS.disc.a, 'disc'],
  [/\bsees?\b|\beyes?\b|sensor|lidar|cones?\b/, PARTS.camera.a, 'camera'],
  [/(what|which) (is|are|s) (this|it|that|the car)\b|about (this|the) car|tell me about|looking at/, 'It is a small electric race car that drives itself. Students at the University of Birmingham Dubai are designing it for Formula Student.']
];
const WORDS = [                                              // most exact names first
  ['battery_mount', 'battery mount|battery bolt'], ['motor_mount', 'motor mount'], ['sus_mount', 'suspension mount|\\btabs?\\b'], ['battery_tray', 'battery tray|under the battery'], ['battery_cover', 'battery cover'], ['front_cover', 'front cover'], ['rear_cover', 'rear cover|back cover|\\bslots?\\b|\\bvents?\\b'], ['nose', '\\bnose\\b'], ['elec_plate', 'electronics plate'], ['motor_plate', 'motor plate|motor holder'], ['controller', 'controller|inverter'], ['steer_motor', 'steering motor|actuator'], ['tie_rod', 'steering rod|tie rod'], ['hoop_diag', 'hoop diagonal'], ['hoop_brace', 'hoop brace'], ['hoop', 'hoop|roll bar'], ['floor_diag', 'floor diagonal'], ['top_diag', 'top diagonal'], ['side_diag', 'diagonal|triangle'], ['v_brace', 'v brace'], ['removable', 'blue tube|take.?out tube'], ['cross', 'cross tube'], ['front_ring', 'front ring|bulkhead'], ['rear_ring', 'back ring'], ['uprights', 'posts?\\b'], ['rear_plate', 'back plate'], ['jack', '\\bjack|\\blift\\b'],
  ['axle_holder', 'axle holder'], ['drive_shaft', 'shaft'], ['axle', 'axle|spool'], ['guard', 'guard|chain cover'], ['side_panel', '\\bbody\\b|panels?\\b|\\bcovers?\\b|\\bshell\\b'], ['sprocket', 'sprocket|\\bgears?\\b'], ['chain', 'chain'], ['cells', 'cells?\\b|lfp|lithium'], ['dcdc', 'low voltage|converter|dc.?dc'], ['cables', 'cable|wire'], ['tsal', 'power light|tsal|green light'], ['radio', 'radio|antenna'], ['camera', 'camera'], ['computer', 'computer|brain|jetson'],
  ['pushrod', 'push ?rod'], ['rocker', 'rocker|bell ?crank'], ['damper', 'damper|shock'], ['spring', 'springs?\\b|coil'], ['toe_link', 'toe link|back wheel link'], ['up_arm', 'upper arm|upper wishbone'], ['low_arm', 'wishbone|\\barms?\\b'], ['caliper', 'caliper|clamp'], ['disc', '\\bdis[ck]s?\\b|rotor'], ['brakes', 'brake pump|\\bebs\\b'], ['upright', 'wheel carrier|upright'], ['hub', '\\bhubs?\\b'], ['tyre', 'tyres?\\b|tires?\\b|rubber'], ['rim', '\\brims?\\b|wheels?\\b'], ['rack', '\\brack'], ['battery', 'batter'], ['motor', 'motor|engine'], ['rails', 'rails?\\b|frame|chassis|tubes?\\b']
].map(([id, w]) => [id, new RegExp(w)]);
const MOTOR = /\bmotor\b(?! (mount|holder|plate|controller|bolt))/, ABOUT = /weigh|heavy|\bkg\b|\bbig\b|\bsize\b|\bwide\b|\blong\b|power|strong|horsepower|\bkw\b|which|\bname\b|model|\btype\b|\bkind\b|\bnew\b|me0909/;
const flat = s => s.toLowerCase().replace(/[^a-z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim();
export function quick(q, part) {
  const s = flat(q), known = ORDER.find(id => flat(PARTS[id].ask) === s); if (known) return { t: PARTS[known].a, show: known };
  if (MOTOR.test(s) && ABOUT.test(s)) return { t: 'The team picked the ME0909. It weighs 10.9 kg and gives up to 7 kW for 30 seconds, about 9 horsepower. It is 175 mm wide and 160 mm long.', show: 'motor' };
  const say = id => ({ t: `${PARTS[id].is} ${PARTS[id].does}`, show: id }), hit = (WORDS.find(([, re]) => re.test(s)) || [])[0], what = /^(what|where|which|show|explain|tell)\b|what (is|are|does|do)\b/.test(s);
  if (/\b(this|that) (part|thing|one)\b/.test(s)) return part ? say(part) : { t: 'Press a part first, then ask me about it.', none: true };
  if (part && !hit && /\b(this|that|it)\b/.test(s) && s.split(' ').length < 7) return say(part);
  if (hit && what && !/(last|long|fast|strong|safe|break|weigh|heavy|big|before|wrong|change|using|which frame|made|material)/.test(s)) return say(hit);
  for (const [re, t, show] of FAQ) if (re.test(s)) return { t, show }; if (hit) return say(hit);
  return { t: 'I do not have that in the car notes. Try asking about one part, like the battery, the frame or the camera.', none: true };
}
