// Single-line pen models. Coordinates share a baseline at 10. The first path
// in each lower-case letter enters at (0,8) and leaves at (advance,8).
// Other paths are genuine pen lifts, e.g. a dot, crossbar or accent.
const lower = {
 a:[10,'M0 8 C1 7 3 2 6 2 C8 2 8.5 4 7 6.5 C5.5 9 3 10.5 2 9.2 C.8 7.6 3.6 3.1 7.9 2.1 C7.1 5.3 5.8 9.7 7.7 9.7 Q8.5 9.7 10 8'],
 b:[10,'M0 8 C4 4 9 -5 6.2 -5.5 C3.4 -5.8 .3 7.9 2.4 9.5 C4.4 11.8 9 7 8.4 3.8 C8.1 1.8 5.3 1.8 5.4 4.5 C5.4 7.6 8.4 9.7 10 8'],
 c:[9,'M0 8 C2.2 5.8 4.9 1 7.4 2.3 C8.3 2.8 7.8 3.9 7 4.3 C7.9 2.4 5.9 2 4.4 3.8 C1.4 7.1 1.6 10 4.8 10 Q6.7 10 9 8'],
 d:[11,'M0 8 C2.2 5.1 4.3 1.8 6.7 2 C9.5 2.2 7.4 6.6 5.4 8.7 C2.8 11.5 .5 9.5 2.9 5.7 C4.2 3.6 6.3 2.4 7.8 2.3 Q9.4 -2 10.1 -5.5 C9 -2.9 5.4 8.6 7.4 9.6 Q8.7 10.6 11 8'],
 e:[9,'M0 8 C2.3 7.1 6.7 5.3 6.7 3.2 C6.8 1.3 4.4 1.8 3.1 4.1 C.8 8 .9 10.2 4.4 10.1 Q6.4 10.1 9 8'],
 f:[9,'M0 8 C4.8 2.7 8.3 -4.2 6.5 -5.4 C3.2 -7.7 2.3 7.6 1.7 13.2 C1 19.4 4.8 17.2 5.7 13 C6.1 10.6 4.7 8.8 3.3 8.7 Q6.9 9.6 9 8'],
 g:[11,'M0 8 C2.5 4.7 4.2 1.8 6.7 2 C9.4 2.2 7.5 6 5.5 8.4 C3.4 11 1.3 10.4 1.8 7.9 C2.2 5.1 5.6 2.3 8.2 2.1 C7.2 6.4 6.4 12 4.4 15.6 C2.3 19.5 -.6 17.2 .9 14.7 C2.8 11.9 6.8 10.6 11 8'],
 h:[11,'M0 8 C4.6 3.2 9.1 -4.8 6.6 -5.6 C3.9 -6.5 1.7 5.9 1.1 10 C3.7 4.8 6 1.3 7.8 2.2 C9.5 3.1 5.8 8.1 7.5 9.6 Q8.7 10.6 11 8'],
 i:[6,'M0 8 Q2.1 5.4 3.4 2.3 C2.4 5.9 .8 10 3 10 Q4.2 10 6 8 M4.6 -.9 L4.8 -1.25'],
 j:[7,'M0 8 Q2.8 4.8 4.1 2.3 C3.1 7.5 2.4 13.6 .3 16.1 C-2 19.2 -4.4 17.2 -2.8 14.7 C-1.3 12.5 3.6 10.6 7 8 M5.1 -.9 L5.3 -1.25'],
 k:[10,'M0 8 C4.6 3.6 9.3 -4.8 6.8 -5.5 C3.9 -6.4 1.7 6.2 1.1 10 C2.2 7.1 4.7 2.6 6.9 2.3 C9.7 1.8 8.2 5.3 4.5 6.2 C6.1 6.2 6.8 7.6 7 8.8 Q7.8 11.1 10 8'],
 l:[7,'M0 8 C4.3 3.4 9.4 -4.8 6.5 -5.5 C3.9 -6.2 .4 6.9 2.4 9.5 Q3.9 11.1 7 8'],
 m:[16,'M0 8 Q2.1 5.4 3.5 2.3 Q2.8 6 1.7 10 C3.8 5.7 6.2 1.2 8 2.3 C9.4 3.2 7.1 7.1 6.3 10 C8.6 5.6 10.8 1.3 12.7 2.3 C14.4 3.3 10.9 8.1 12.5 9.7 Q13.8 10.6 16 8'],
 n:[11,'M0 8 Q2.1 5.4 3.4 2.3 Q2.8 6 1.7 10 C3.9 5.6 6.2 1.2 8 2.3 C9.7 3.4 6 8.1 7.6 9.7 Q8.8 10.6 11 8'],
 o:[10,'M0 8 C2.2 5.5 5.1 1 7 2.2 C9.6 3.8 6.5 9.6 4 10 C.8 10.5 1.4 6.5 3.4 4 C4.6 2.4 6.2 1.8 7 2.2 C6.1 4.7 7.3 7.6 10 8'],
 p:[11,'M0 8 Q2.2 4.9 3.8 2.1 Q2.2 9.7 .4 17 C2.5 8.5 4.9 1.5 7.6 2.2 C10.2 2.9 7.8 8.2 5.6 9.4 C3.8 10.6 3.5 9.4 4.4 8.6 Q7 11 11 8'],
 q:[11,'M0 8 C2.4 4.8 4.6 1.7 6.9 2.1 C9.2 2.5 7.5 6.3 5.6 8.4 C3.1 11.2 1.1 10.2 2 7.4 C2.8 4.9 5.6 2.3 8.2 2.1 C6.8 7.8 5 14.6 5 16.6 C5.3 18.6 8.2 16.9 8.3 14.4 C8.5 12.4 5.7 12.2 6.6 10.9 Q7.8 9.9 11 8'],
 r:[9,'M0 8 C2.1 5.2 3.8 2.4 4 1.5 C4.4 .1 2.9 .1 2.9 1.5 C3 3 5.1 3.3 6.6 2.8 C5.4 5.4 3.6 8.7 5.4 9.7 Q6.8 10.6 9 8'],
 s:[9,'M0 8 C2.5 6.1 4.7 3.1 5.7 1.4 C4.9 3.9 7.8 6 6.6 8.4 C5.3 10.9 1.8 10.6 1.8 8.8 C2 7.4 3.4 8.3 4.5 9.3 Q6.5 10.4 9 8'],
 t:[7,'M0 8 Q3.1 4.1 5.2 -2.1 C4 2.6 1.2 8.3 3.1 9.7 Q4.5 10.6 7 8 M1.9 2.1 Q4.6 1.7 6.5 1.9'],
 u:[11,'M0 8 Q2.3 5.1 3.5 2 C2 5.5 .9 9 2.8 9.8 C5.1 10.8 7.5 5.5 8.4 2.1 C7.1 6.4 6.1 9 7.8 9.8 Q9 10.4 11 8'],
 v:[10,'M0 8 C1.7 5.6 3.1 2.2 3.6 2 C3 5.2 2 9 3.9 9.8 C6.8 11.1 9.6 4.3 8.1 2.2 C6.6 .9 5.9 3.1 6.6 4.7 Q7.7 7.3 10 8'],
 w:[15,'M0 8 Q2 5.5 3.5 2 C2.3 5.6 1.2 9.2 3.2 9.9 C5.4 10.8 7.7 5.4 8.4 2.1 C7.2 6.2 6.5 9.5 8.4 10 C11.6 10.7 14.5 4.1 12.7 2.2 C11.2 .7 10.5 3.3 11.3 4.8 Q12.6 7.1 15 8'],
 x:[10,'M0 8 C2.4 4.8 3.4 1.3 5.1 2.4 C6.5 3.4 4.9 8.3 6.6 9.6 Q7.9 10.9 10 8 M9 2.2 Q6 5.4 1.9 10'],
 y:[11,'M0 8 Q2.2 5.3 3.5 2.1 C2.3 5.5 1.1 9 2.8 9.8 C5.4 11 7.7 5 8.6 2.1 C7.1 7.9 6.4 13.3 4.4 16 C2.3 19.1 -.4 17.4 .9 14.9 C2.4 12.3 7.6 10.2 11 8'],
 z:[9,'M0 8 C2.4 5.8 3 2.2 5.6 2.2 C8.6 2.1 6.9 6 4 7.6 C6.1 6.2 8.3 6.4 7.3 9.2 C6.5 11.8 3.9 16.6 1.6 17.3 C-.9 18.1 -.9 15.4 .9 13.7 Q4.6 10.6 9 8']
};

// Capitals have a pen lift before their entry flourish. The lower-case letter
// following a capital continues from the same exit as a lower-case pair.
const upper = {
 A:[14,'M-1 9 C-2 7.5 1.3 6 3.2 7 C4.8 7.9 3.5 10.8 1.5 10 C5.6 7.1 10.3 -3.2 12 -5 C12 -1.4 8.3 8.7 11.1 9.7 Q12.5 10.4 14 8 M4.9 4.6 Q8 3.8 11.8 4.2'],
 B:[14,'M0 8 C3.2 4.3 5.5 -1.1 6.3 -4.4 Q5 1.9 2.5 10 C3.9 6.4 6.2 -2.5 6.3 -4.4 C4 -4.1 1.4 -2.7 1.4 -1.2 C1.3 .8 3.2 .2 3.8 -1.1 M6.3 -4.4 C15 -7.2 16.5 -.3 7.6 2.1 C15.2 -.1 13.7 7.8 8.1 9.6 C5.8 10.4 4.3 9.1 6.2 7.9 C8.2 6.5 10.1 11.2 14 8'],
 C:[14,'M11.8 -.9 C15 -4.4 11.9 -6.4 8.1 -4.7 C3.6 -2.7 .5 3.7 1.4 7.4 C2.7 12.5 9.6 10.8 14 8'],
 D:[15,'M3.2 -2.1 C.1 .2 .6 -2.7 3.4 -3.9 C6.5 -5.2 13.5 -6.5 14.6 -.6 C15.7 5.5 8.3 11.3 3.3 9.7 C.9 8.8 2.1 6.9 4 6.4 Q5.7 .3 7.3 -4.4 M4 6.4 C6 6.4 10.8 11.8 15 8'],
 E:[13,'M11.3 -1.5 C14.2 -4.5 10.8 -6.2 7.8 -4.8 C3.7 -3 3.6 1.4 7.6 1.5 C10.1 1.6 9.7 -.1 8 0 C4 .5 .1 5.5 1.8 8.6 C3.5 11.7 9.2 10.8 13 8'],
 F:[13,'M.5 -.9 C-.2 -4.1 4.7 -5.4 8 -4.8 Q12.8 -4.1 15 -5.2 M9.2 -4.6 C7 .7 5.4 8.2 3.1 10 C1.4 11.2 -.5 10 .4 8.5 C2.4 5.5 7.4 12.8 13 8 M4.5 1.8 Q8.1 1.1 11.2 1.5'],
 G:[15,'M11.6 -1 C15 -4.7 11.3 -6.3 7.6 -4.5 C2.3 -1.8 -.5 6.2 2.1 8.8 C4.5 11.2 9.1 7.9 11 3.5 C9.6 8.2 8.6 14.5 5.6 16.8 C2.8 18.8 1 15.9 3.7 13.8 Q8.1 10.8 15 8'],
 H:[16,'M0 -.5 C1.2 -4 6.3 -6.4 6.7 -4.9 C7.2 -3.2 3.9 6 2.6 10 M8.3 3.1 C3.4 1.9 3.4 4.8 6.8 4.2 C10 3.7 13.6 -.5 14.1 -5 C12.8 -2.5 8.7 7.5 11.8 9.6 Q13.5 11 16 8'],
 I:[9,'M-.3 -1 C2 -4.2 7.3 -6.3 8.4 -4.7 C9.1 -3.5 6.1 -.1 4.7 3.4 C3.4 6.8 4.1 9.8 1.8 10 C-.1 10.4 -.3 8.2 1.3 7.4 C3.1 6.2 5 11.5 9 8'],
 J:[11,'M.1 -1 C3 -4.5 8.1 -6 9.6 -4.7 C7.9 .5 6.5 11.7 3.4 15.7 C.4 19.6 -2.5 16.1 .3 13.1 C2.2 11.1 6.7 10.8 11 8'],
 K:[15,'M.1 -.9 C1.9 -4.2 6.2 -6.1 7 -4.8 Q5.6 1.8 2.4 10 M15 -4.7 C12.9 -5.9 12 -2 8.5 .9 Q6.2 2.9 4.6 3.1 C7.4 2.5 8.4 4.4 9.2 7.1 C10.2 10.3 12.7 11 15 8'],
 L:[13,'M.3 3 C1.9 4.5 7.2 2.8 9.8 -1.2 C12 -4.8 9.1 -6.5 6.8 -3.6 C4.2 -.4 4.9 6.8 2.1 9.2 C.5 10.5 -.4 9.2 .7 8.3 C3.2 6.3 8.6 12.7 13 8'],
 M:[19,'M-1 -.6 C1.8 -3.9 5.2 -6.3 6.1 -5 Q4.9 2.8 1.7 10 C5.7 3.2 9.9 -3.2 12.5 -5 Q11.9 .9 8.2 9.2 C11.7 3.6 16.1 -3.1 18 -5 C17.6 .8 13.4 8.1 15.4 9.7 Q16.8 10.8 19 8'],
 N:[16,'M-.5 -1 C2 -4.1 5.1 -5.7 6.1 -4.9 Q5.9 2.1 2.2 10 Q5.2 3.5 6 -4.6 Q7 .7 10.1 8.4 C12.1 3.4 13.6 -3.4 16.1 -5.1 M10.1 8.4 C11.1 10.9 13.8 10.2 16 8'],
 O:[16,'M10.1 -4.5 C6.1 -6.6 .5 -.2 1.1 6.1 C1.5 11.7 8.4 11.5 12.2 5.9 C15.7 .8 14 -4.5 10.1 -4.5 C7.8 -4.4 8.3 -.9 10.5 1.8 C12.5 4.2 13.8 6.9 16 8'],
 P:[14,'M-.2 -1 C.4 -3.8 3.9 -5.5 7 -4.9 Q5.3 2.9 2.4 10 M7 -4.9 C15.9 -7.2 17.1 .2 10.6 3.8 C7.4 5.4 4.2 4.5 5.6 2.9 M3.1 8.5 C6.6 6.2 10.2 12.4 14 8'],
 Q:[16,'M10 -4.6 C5.8 -6.4 .6 .5 1.2 6 C1.9 12 9.1 11.2 12.4 5.5 C15.7 -.1 13.6 -5.5 10 -4.6 M5.9 7.8 C7.8 3.8 10.7 13.5 16 8'],
 R:[15,'M-.2 -1 C.7 -3.8 4.5 -5.7 7 -4.9 Q5.2 3.8 2.4 10 M7 -4.9 C15.6 -7.2 16.7 -.6 9.9 2.1 Q7.8 2.9 5.5 2.9 C8.7 2.4 9.4 4.2 10 7.1 C10.7 10.4 13.1 11 15 8'],
 S:[14,'M11.7 -1.1 C15.3 -4.8 10.1 -6.4 6.8 -4.4 C1.7 -1.3 7.3 1.2 9 3.3 C12 7.1 7.2 11.4 2.9 9.6 C.2 8.4 1.1 5.6 3 5.8 C6 6.2 8.8 12.2 14 8'],
 T:[14,'M-.2 -.9 C1 -4.7 5.3 -5.3 9.3 -4.5 Q13.3 -3.9 16 -5.1 M9.8 -4.6 C8 0 4.6 7.9 6.7 9.6 Q9 11.3 14 8'],
 U:[15,'M-.4 -1 C2.2 -4.5 5.8 -6.4 6.5 -4.8 C5.8 -1.3 .4 8.1 3.7 9.7 C7 11.5 12.2 3.2 14 -4.7 C12.5 .8 9.5 8.3 11.6 9.7 Q13 10.7 15 8'],
 V:[15,'M-.4 -1.1 C1.6 -4.1 6 -6.2 6.4 -4.7 C5.5 -.7 2.5 6.9 4.2 9.8 C7.6 9.6 15.9 -2.4 14.2 -4.9 C12.5 -7 10.4 -4 11.9 -1.3 M4.7 9.6 C8.4 7.8 10.9 12.1 15 8'],
 W:[20,'M-.2 -1 C2 -4.2 5.4 -6 6.4 -4.8 C5.5 -.8 2.9 7.6 4.1 10 C7.7 7.3 11.3 .9 12.6 -4 Q10 5.2 10.6 10 C15.1 7.5 21.4 -2.6 19.5 -4.9 C17.8 -6.9 15.8 -3.7 17.2 -1.5 M10.9 9.8 C14 8 16.6 11.4 20 8'],
 X:[15,'M.1 -1 C3.5 -6.8 7.2 -5.7 7.5 -1.6 C7.9 3.1 6.4 7.3 10.1 9.6 Q12.5 11.1 15 8 M15 -5 C10.6 -3.4 6.2 5.8 1.5 10'],
 Y:[16,'M-.2 -1 C2.6 -4.5 5.8 -6.2 6.6 -4.8 C5.9 -.4 2.9 5.7 5.1 7.2 C7.7 9.2 12.1 2.9 14.2 -4.8 C12.1 2.4 10.3 12.5 7.2 16.1 C4.1 19.6 1.8 16.5 4.2 14 Q9.2 10.3 16 8'],
 Z:[15,'M.2 -1 C1.6 -4.3 5.6 -5.2 8.8 -4.6 Q11.8 -3.9 14.3 -5 C11.3 -1.2 4.4 5.2 1.9 9.8 C6.1 7.7 10.9 12.5 15 8 M5.4 2.6 Q8.4 2 10.2 2.3']
};

const digits = {
 0:[11,'M6.7 -4.7 C3.6 -5.1 1 .2 1 4.5 C1 7.8 2.3 10 4.6 10 C7.7 10 10 4.9 9.9 1 C9.8 -2.4 8.9 -4.5 6.7 -4.7'],
 1:[9,'M1.5 -.5 Q4.2 -2.1 6.7 -4.8 L4.2 10 M1.2 10 Q4.4 9.8 7.3 10'],
 2:[11,'M1.2 -.8 C2 -3.7 4.3 -5.1 6.8 -4.6 C9.4 -4.2 10.1 -1.4 8.6 1.2 C6.9 4.1 3.5 6.7 1 9.7 Q5.7 9.4 9.6 9.8'],
 3:[11,'M1.6 -2.9 C3.7 -5.2 8.3 -5.7 9 -2.4 C9.6 .3 6.1 2.2 4 2.6 C7.4 1.5 10 3.2 9.2 6.4 C8.1 10.6 2.9 11.4 .6 8.3'],
 4:[11,'M8 -4.6 L.9 5 L10 5 M8.3 -4.6 L6.2 10'],
 5:[11,'M9.8 -4.4 Q6.4 -4.3 3.1 -4.5 L1.8 1.8 C4.1 .5 8.3 .4 9 3.9 C10.1 8.9 4.2 12.2 .9 8.5'],
 6:[11,'M8.8 -4.7 C5 -4.1 1.3 .9 1.1 5.5 C.8 9.3 3.5 11 6.2 9.7 C9.2 8.3 10.5 4.8 8.2 2.9 C6.4 1.5 3.4 2.4 1.3 5.5'],
 7:[11,'M1.6 -4.3 Q5.6 -4.7 10 -4.4 C7.5 -.8 4.2 5.2 3 10 M3.9 2.1 L8.1 2.1'],
 8:[11,'M5.5 2.4 C2.8 1.1 1.6 -.6 2.7 -2.7 C4 -5.3 8.8 -5.6 9.3 -2.5 C9.7 -.1 7.1 1.5 5.5 2.4 C2.6 3.9 .5 5.1 1.2 7.9 C2.2 11.6 8.2 10.8 9 7.5 C9.5 5.4 7.8 3.7 5.5 2.4'],
 9:[11,'M9 0 C9.3 -3.7 7 -5.8 4.1 -4.4 C1.3 -3.1 .3 .2 1.7 2.7 C3.4 5.4 7.9 3.5 9 0 C8.7 4.5 5.8 8.8 2.9 10']
};

const accentMarks = {
 '\u0301':'M-.9 0 Q.4 -.9 2.1 -2.4', // acute
 '\u0300':'M.9 0 L-1.5 -2.4', // grave
 '\u0302':'M-2.1 0 L.4 -2.2 L2.3 -.1',
 '\u0303':'M-2.9 -.3 C-1.1 -3.3 .3 .4 1.9 -1.2 Q2.6 -1.7 3 -2.4',
 '\u0308':'M-1.6 -.4 L-1.5 -.7 M1.5 -.4 L1.6 -.7',
 '\u0327':'M0 -.1 Q-.8 .8 -1.4 1.3 C1.3 1.2 1 3.8 -1.7 3.9'
};

// These paths are authored here. Subdivide their Bézier curves once, in the
// model coordinate space. Scale and translate the polylines per recognition.
const pathCache = new Map();
const midpoint = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
function distanceToSegment(point,start,end) {
 const dx=end[0]-start[0],dy=end[1]-start[1];
 const t=Math.max(0,Math.min(1,((point[0]-start[0])*dx+(point[1]-start[1])*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(point[0]-start[0]-t*dx,point[1]-start[1]-t*dy);
}
function flattenCubic(out,p,a,b,q,level=0) {
 if(level>=8||Math.max(distanceToSegment(a,p,q),distanceToSegment(b,p,q))<=.047){
  out.push(q);return;
 }
 const pa=midpoint(p,a),ab=midpoint(a,b),bq=midpoint(b,q);
 const left=midpoint(pa,ab),right=midpoint(ab,bq),split=midpoint(left,right);
 flattenCubic(out,p,pa,left,split,level+1);
 flattenCubic(out,split,right,bq,q,level+1);
}
export function pathsFor(model){
 if(pathCache.has(model))return pathCache.get(model);
 const tokens=model.match(/[MLQC]|-?(?:\d*\.\d+|\d+)/g);
 const paths=[];let path,i=0;
 const point=()=>[Number(tokens[i++]),Number(tokens[i++])];
 while(i<tokens.length){
  const command=tokens[i++];
  if(command==='M'){path=[point()];paths.push(path);continue;}
  if(command==='L'){path.push(point());continue;}
  const start=path[path.length-1],a=point(),b=point();
  if(command==='Q'){
   const nearStart=[(start[0]+2*a[0])/3,(start[1]+2*a[1])/3];
   const nearEnd=[(b[0]+2*a[0])/3,(b[1]+2*a[1])/3];
   flattenCubic(path,start,nearStart,nearEnd,b);
  }else{
   flattenCubic(path,start,a,b,point());
  }
 }
 pathCache.set(model,paths);return paths;
}
const supportedText = /^[A-Za-z0-9ÁÀÂÃÉÊÍÓÔÕÚÜÇáàâãéêíóôõúüç ]+$/u;
function getBounds(strokes){
 if(!Array.isArray(strokes)||!strokes.length)return null;
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const stroke of strokes){
  if(!Array.isArray(stroke)||!stroke.length)return null;
  for(const point of stroke){
   if(!Array.isArray(point)||point.length<2||!Number.isFinite(point[0])||!Number.isFinite(point[1]))return null;
   const [x,y]=point;
   x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
  }
 }
 return {x0,y0,width:x1-x0,height:y1-y0};
}
const offsetPath=(path,dx,dy=0)=>path.map(([x,y])=>[dx+x,dy+y]);

/**
 * Redraw a confirmed number or word as pen paths in its original bounding box.
 * Unrecognised characters, unsuitable input and degenerate boxes are returned
 * untouched. The caller owns recognition, grouping and its confidence policy.
 */
export function renderHandwriting(text,strokes,{style='auto'}={}) {
 if(typeof text!=='string'||text.length>96)return strokes;
 const label=text.trim().normalize('NFC');
 if(!label||label.length>48||!supportedText.test(label))return strokes;
 if(style==='number'&&!/^\d+$/.test(label))return strokes;
 const target=getBounds(strokes);
 if(!target||target.width<=0||target.height<=0)return strokes;
 const output=[];let x=0,tail=null,previousWasDigit=false;
 for(const char of label){
  if(char===' '){x+=6;tail=null;previousWasDigit=false;continue;}
  const [base,accent]=[...char.normalize('NFD')];
  const isLower=Object.hasOwn(lower,base),isDigit=Object.hasOwn(digits,base);
  const [advance,spec]=(isDigit?digits:isLower?lower:upper)[base];
  if(previousWasDigit!==isDigit&&output.length&&tail)x+=.65;
  const outlines=pathsFor(spec);
  let exit=null;
  for(const [i,shape] of outlines.entries()){
   // Accented i takes the accent in place of its regular dot.
   if(base==='i'&&accent&&i===1)continue;
   let path=offsetPath(shape,x);
   if(i===0&&isLower&&tail){
    for(let j=1;j<path.length;j++)tail.push(path[j]);
    path=tail;
   }else output.push(path);
   const last=shape[shape.length-1];
   if(last[0]===advance&&last[1]===8)exit=path;
  }
  if(accent){
   const below=accent==='\u0327';
   const anchorX=below?advance*.45:isLower?advance*.6+1:advance*.63;
   const anchorY=below?10:isLower?.2:-6.5;
   for(const mark of pathsFor(accentMarks[accent]))output.push(offsetPath(mark,x+anchorX,anchorY));
  }
  tail=isDigit?null:exit;x+=advance;previousWasDigit=isDigit;
 }
 const bounds=getBounds(output);
 if(!bounds||!bounds.width||!bounds.height)return strokes;
 const sx=target.width/bounds.width,sy=target.height/bounds.height;
 return output.map(path=>path.map(([px,py])=>[
  target.x0+(px-bounds.x0)*sx,target.y0+(py-bounds.y0)*sy
 ]));
}
