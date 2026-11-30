import { useEffect, useState } from 'react';

const toneStyles = {
  error: {
    color: '#991B1B',
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  success: {
    color: '#166534',
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  info: {
    color: '#0077B6',
    backgroundColor: '#E6F2F8',
    borderColor: '#B6DCEB',
  },
};

export default function Alert({ tone, children }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    if (tone !== 'success') return undefined;
    const timeoutId = window.setTimeout(() => setVisible(false), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [tone, children]);

  if (!visible) return null;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      style={{
        ...toneStyles[tone],
        border: `1px solid ${toneStyles[tone].borderColor}`,
        borderRadius: '0.75rem',
        marginBottom: '1rem',
        padding: '0.75rem 1rem',
        textAlign: 'center',
      }}
    >
      {children}
    </div>
  );
}
