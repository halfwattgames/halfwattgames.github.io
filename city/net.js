// Street network shared by the city builder, the traffic and the people.
export const RX = [-148, -86, -28, 28, 84, 138], RZ = [-150, -92, -30, 26, 80, 132], HW = 5.5, LANE = 1.72, WALK = 8.3;
export const EDGE = 60;                                  // how far the two outer sides run on into the background city
// h(i,j): street along RZ[j] from RX[i] to RX[i+1]; v(i,j): street along RX[i] from RZ[j] to RZ[j+1]. -1 is the stretch leaving town.
export const h = (i, j) => i >= -1 && i <= 4 && j >= 0 && j <= 5 && !(j === 1 && i <= 0);
export const v = (i, j) => j >= -1 && j <= 4 && i >= 0 && i <= 5 && !(i === 3 && j === 4);
export const legs = (i, j) => ({ e:h(i, j), w:h(i - 1, j), s:v(i, j), n:v(i, j - 1) });
export const nLegs = (i, j) => { const l = legs(i, j); return l.e + l.w + l.s + l.n; };
export const junction = (i, j) => { const l = legs(i, j), n = nLegs(i, j); return n >= 3 || (n === 2 && !(l.e && l.w) && !(l.n && l.s)); };
export const x = i => i < 0 ? RX[0] - EDGE : RX[i], z = j => j < 0 ? RZ[0] - EDGE : RZ[j];
