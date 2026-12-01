import { Color, Group, InstancedMesh, Object3D, SphereGeometry, Vector3 } from 'three';
import { anchoPiel } from './bloque.js';
import { arcilla, azar, curva, tubos } from './formas.js';
import { fondoPiel } from './perfilFoliculo.js';
import { azulVasos, rojoVasos } from './redesDermis.js';

export function crearHipodermis() {
  const grupo = new Group();
  const aleatorio = azar(303);
  const lobulos = [];
  const tabiques = [];
  const rojos = [];
  const azules = [];
  const tonos = [0xf4b800, 0xfcca04, 0xf9bf05, 0xffd01c, 0xeeb300].map((color) => new Color(color));
  const frente = (x, z) => [x, z];
  const costado = (z, x) => [x, z];

  function racimos(centros, cara, profundidad, proporcion) {
    for (const [i, centro] of centros.entries()) {
      const sesgo = (aleatorio() - 0.5) * 0.13;
      const enCorte = cara === frente;
      for (const [desplazamiento, y, rx, ry] of [
        [-0.22, -1.02, 0.21, 0.193], [0.18, -1.04, 0.235, 0.186], [-0.01, -1.19, 0.188, 0.166],
        [-0.23, -1.34, 0.202, 0.179], [0.19, -1.33, 0.212, 0.164], [-0.018, -1.404, 0.164, 0.111],
      ]) {
        const lateral = centro + proporcion * (desplazamiento + sesgo + 0.125 * (aleatorio() - 0.5));
        const normal = profundidad + (aleatorio() - 0.5) * 0.055;
        const [x, z] = cara(lateral, normal);
        const [radioX, radioZ] = cara(rx * proporcion * (0.77 + aleatorio() * 0.34), 0.134);
        const giro = (aleatorio() - 0.5) * 0.9;
        lobulos.push({
          x, y: y + (aleatorio() - 0.5) * 0.10, z,
          escala: [radioX, ry * (0.88 + aleatorio() * 0.22), radioZ],
          giro, enCorte, color: tonos[(i + Math.floor(aleatorio() * tonos.length)) % tonos.length],
        });
      }
      if (i === centros.length - 1) continue;
      const limite = (centro + centros[i + 1]) / 2;
      const trayecto = curva([
        [limite - 0.07, -1.50, 0.02], [limite + 0.025, -1.32, 0.075],
        [limite - 0.047, -1.13, 0.098], [limite + 0.05, -0.92, 0.082], [limite - 0.12, -0.75, 0.012],
      ].map(([lateral, y, relieve]) => {
        const [x, z] = cara(lateral, profundidad + Math.sign(profundidad) * relieve);
        return [x, y, z];
      }));
      tabiques.push({ trayecto, radio: 0.027, segmentos: 14 });
      if (i % 2 !== (enCorte ? 0 : 1)) continue;
      for (const [red, lado] of [[rojos, -1], [azules, 1]]) {
        for (const puntos of [
          [[-0.02, -1.49], [0.02, -1.30], [-0.035, -1.13], [0.056, -0.94], [-0.08, -0.72]],
          [[-0.035, -1.13], [0.15 * lado, -1.17], [0.29 * lado, -1.11]],
        ]) {
          const trayecto = curva(puntos.map(([lateral, y]) => {
            const [x, z] = cara(limite + proporcion * (lateral + lado * 0.055),
              profundidad + Math.sign(profundidad) * 0.076);
            return [x, y + lado * 0.023, z];
          }));
          red.push({ trayecto, radio: red === rojos ? 0.030 : 0.028, segmentos: 12 });
        }
      }
    }
  }

  const centros = [-2.63, -1.60, -0.58, 0.49, 1.55, 2.65];
  for (const lado of [-1, 1]) {
    racimos(centros, frente, lado * (fondoPiel - 0.031), 1);
    racimos([-0.72, 0, 0.72], costado, lado * (anchoPiel - 0.046), 0.73);
  }

  const grasa = new InstancedMesh(new SphereGeometry(1, 12, 8), arcilla(0xffffff, { sheen: 0.04 }), lobulos.length);
  const muestra = new Object3D();
  lobulos.forEach(({ x, y, z, escala, giro, enCorte, color }, i) => {
    muestra.position.set(x, y, z);
    muestra.rotation.set(enCorte ? 0 : giro, 0, enCorte ? giro : 0);
    muestra.scale.set(...escala);
    muestra.updateMatrix();
    grasa.setMatrixAt(i, muestra.matrix);
    grasa.setColorAt(i, color);
  });
  grasa.receiveShadow = true;
  grupo.add(grasa, tubos(tabiques, arcilla(0xf6dea5), 6));
  const vasos = [];
  for (const [tramos, color] of [[rojos, rojoVasos], [azules, azulVasos]]) {
    const pieza = tubos(tramos, arcilla(color, { sheen: 0.04 }), 7);
    grupo.add(pieza);
    vasos.push(...[0.18, 0.91, 0.55].flatMap((t) => tramos.map(({ trayecto }) => ({
      pieza,
      punto: (destino) => pieza.localToWorld(trayecto.getPoint(t, destino)),
    }))));
  }

  const preferencia = new Vector3(-2.71, -1.40, fondoPiel + 0.05);
  const puntos = lobulos.map(({ x, y, z }) => new Vector3(x, y, z))
    .sort((a, b) => a.distanceToSquared(preferencia) - b.distanceToSquared(preferencia));
  const anclajes = puntos.map((punto) => ({
    pieza: grasa,
    punto: (destino) => grasa.localToWorld(destino.copy(punto)),
  }));
  return { grupo, anclajes, vasos };
}
