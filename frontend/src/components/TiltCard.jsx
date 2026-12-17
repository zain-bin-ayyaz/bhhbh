// A card that tilts in 3D toward the cursor, with a light glare that follows it.
// When nobody is hovering it, it still drifts gently on its own so the 3D effect is never static.
import { useEffect, useRef } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion';

export default function TiltCard({ children, className = '', max = 14, ...props }) {
  const ref = useRef(null);
  const idleX = useRef(null);
  const idleY = useRef(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 120, damping: 18, mass: 0.5 });
  const sy = useSpring(py, { stiffness: 120, damping: 18, mass: 0.5 });

  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const glareX = useTransform(sx, [0, 1], ['10%', '90%']);
  const glareY = useTransform(sy, [0, 1], ['10%', '90%']);
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX} ${glareY}, rgba(255,255,255,.22), transparent 60%)`;

  const startIdle = () => {
    idleX.current = animate(px, [0.5, 0.78, 0.22, 0.5], { duration: 7, repeat: Infinity, ease: 'easeInOut' });
    idleY.current = animate(py, [0.5, 0.26, 0.74, 0.5], { duration: 9, repeat: Infinity, ease: 'easeInOut' });
  };
  const stopIdle = () => {
    idleX.current?.stop();
    idleY.current?.stop();
  };

  useEffect(() => {
    startIdle();
    return stopIdle;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMove = (e) => {
    stopIdle();
    const rect = ref.current.getBoundingClientRect();
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
    startIdle();
  };

  return (
    <motion.div
      ref={ref}
      className={`tilt-card ${className}`}
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      {...props}
    >
      <motion.div className="tilt-glare" style={{ background: glare }} />
      <div className="tilt-content">{children}</div>
    </motion.div>
  );
}
