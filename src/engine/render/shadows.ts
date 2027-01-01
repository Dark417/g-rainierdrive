// Tags opaque lit meshes for directional shadow casting and receiving once when added to the scene.
import type { InstancedMesh, Mesh, MeshLambertMaterial, Object3D } from 'three';

/**
 * Sets `receiveShadow` and `castShadow` on opaque lit meshes in `obj` (and its subtree).
 * Terrain tiles and road decals (`userData.__noCastShadow`) receive shadows without casting them.
 */
export function tagShadows(obj: Object3D): void {
  if ((obj as Mesh).isMesh && !obj.userData.__shadowTagged) {
    obj.userData.__shadowTagged = true;
    const mesh = obj as Mesh;
    const mat = mesh.material as (MeshLambertMaterial & { isMeshBasicMaterial?: boolean }) | undefined;
    if (mat && !Array.isArray(mat) && !mat.isMeshBasicMaterial && !mat.transparent) {
      mesh.receiveShadow = true;
      if (!mesh.userData.__noCastShadow) {
        const isInstanced = (mesh as InstancedMesh).isInstancedMesh === true;
        if (!isInstanced && !mat.vertexColors && mat.userData?.clip !== undefined) {
          mesh.castShadow = false;
        } else if (!isInstanced && !mat.vertexColors && mat.map !== null) {
          if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
          mesh.castShadow = (mesh.geometry.boundingSphere?.radius ?? 0) <= 50;
        } else {
          mesh.castShadow = true;
        }
      }
    }
  }
  const ch = obj.children;
  for (let i = 0; i < ch.length; i++) tagShadows(ch[i]);
}
