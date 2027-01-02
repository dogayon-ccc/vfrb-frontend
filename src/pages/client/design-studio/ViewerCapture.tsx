// Lives inside the 3D canvas and hands the workspace a way to take pictures and record a turn.
import { useImperativeHandle, type MutableRefObject, type Ref } from 'react';
import { useThree } from '@react-three/fiber';
import { composite, videoType, VIDEO_SHAPES, type Viewer3D } from './previewCapture';

export default function ViewerCapture({ handleRef, spinRef }: { handleRef?: Ref<Viewer3D>; spinRef: MutableRefObject<number | null> }) {
  const { gl, scene, camera } = useThree();
  useImperativeHandle(handleRef, () => ({
    snapshot: backdrop => {
      gl.render(scene, camera);
      const src = gl.domElement, out = document.createElement('canvas');
      out.width = 1600; out.height = 2000;
      composite(out.getContext('2d')!, out.width, out.height, src, backdrop);
      return out.toDataURL('image/png');
    },
    record: ({ shape, seconds, backdrop, onProgress, signal }) => new Promise((resolve, reject) => {
      const type = videoType();
      if (!type) return reject(new Error('unsupported'));
      const { w, h } = VIDEO_SHAPES[shape], out = document.createElement('canvas');
      out.width = w; out.height = h;
      const ctx = out.getContext('2d')!;
      gl.render(scene, camera); // the drawing buffer is empty between frames, so draw before the first copy
      composite(ctx, w, h, gl.domElement, backdrop);
      const stream = out.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type.mime, videoBitsPerSecond: 8_000_000 }), chunks: Blob[] = [];
      let frame = 0, start = 0;
      const finish = () => { cancelAnimationFrame(frame); spinRef.current = null; stream.getTracks().forEach(t => t.stop()); };
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onerror = () => { finish(); reject(new Error('recorder')); };
      rec.onstop = () => { finish(); if (signal.aborted) reject(new Error('cancelled')); else resolve({ blob: new Blob(chunks, { type: type.mime }), ext: type.ext }); };
      const tick = (now: number) => {
        start ||= now;
        const p = Math.min(1, (now - start) / (seconds * 1000));
        spinRef.current = p * Math.PI * 2;
        const group = scene.getObjectByName('vfrb-turn');
        if (group) group.rotation.y = spinRef.current;
        gl.render(scene, camera);
        composite(ctx, w, h, gl.domElement, backdrop);
        onProgress(p);
        if (p >= 1 || signal.aborted) rec.stop(); else frame = requestAnimationFrame(tick);
      };
      rec.start(250);
      frame = requestAnimationFrame(tick);
    }),
  }), [gl, scene, camera, spinRef]);
  return null;
}
