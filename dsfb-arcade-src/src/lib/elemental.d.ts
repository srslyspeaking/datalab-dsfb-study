import type { Scene, Vector3, PerspectiveCamera, WebGLRenderer } from 'three'
export class Elemental {
  constructor(scene:Scene)
  charge(kind:string, point:Vector3):void
  hit(kind:string, point:Vector3, big:boolean, ranged:boolean, source?:()=>Vector3, target?:()=>Vector3):void
  update(dt:number,camera:PerspectiveCamera,renderer:WebGLRenderer):void
  dispose():void
}
