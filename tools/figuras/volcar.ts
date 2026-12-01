// Vuelca cada ejercicio con la escena de figura que le toca, para auditar.
import { LIBRARY, patternOf } from '../../src/domain/exerciseLibrary';
import { sceneFor, SCENES } from '../../src/ui/figure/scenes';
import { writeFileSync } from 'node:fs';
const keyOf = new Map<object, string>();
for (const [k, v] of Object.entries(SCENES)) if (typeof v !== 'string') keyOf.set(v, k);
const rows = LIBRARY.map((ex) => {
  const sc = sceneFor(ex, patternOf(ex.id));
  return { id: ex.id, name: ex.name, pattern: patternOf(ex.id) ?? '', equipment: ex.equipment, machine: ex.machine, primary: ex.primary, secondary: ex.secondary, focus: ex.focus, type: ex.type, category: ex.category, scene: keyOf.get(sc) ?? '?' };
});
writeFileSync('tools/figuras/ejercicios.json', JSON.stringify(rows, null, 1));
console.log(rows.length);
