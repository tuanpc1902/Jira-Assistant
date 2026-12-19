import { useState } from 'react';
import { Copy } from 'lucide-react';
import { tr } from './i18n';

export function CopyText({ text }: { text: string }) {
  const [notice, setNotice] = useState('');
  return (
    <div className="assistant-copy">
      <button type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setNotice(tr('assistant:copied'));
        } catch {
          setNotice(tr('assistant:copyError'));
        }
      }}>
        <Copy aria-hidden="true" />{tr('assistant:copy')}
      </button>
      {notice && <small role="status">{notice}</small>}
    </div>
  );
}

