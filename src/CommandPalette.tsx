import { Fragment, useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { tr } from './i18n';
import type { WorkCommand } from './workCommands';
import './command-palette.css';

const mac = /mac/i.test(navigator.platform);
export const paletteShortcut = mac ? '⌘K' : 'Ctrl+K';
/** On a Mac, Ctrl+K deletes to the end of the line and has to keep doing so. Browser autofill sends key events without a key. */
export const isPaletteShortcut = (event: KeyboardEvent) =>
  event.key?.toLowerCase() === 'k' && (mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) && !event.shiftKey && !event.altKey;

/** Finds and runs a command from the keyboard. The focus stays in the text field; the list follows it. */
export function CommandPalette({ commands, close }: { commands: (query: string) => WorkCommand[]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const found = commands(query);
  const selected = found[Math.min(active, found.length - 1)];
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const selectedId = selected?.id;
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  function run(command?: WorkCommand) {
    if (!command) return;
    // The command may open a dialog of its own, so this one goes first.
    close();
    command.run();
  }
  function keyDown(event: React.KeyboardEvent) {
    // Vietnamese and other input methods use Enter and the arrows while a word is being composed.
    if (event.nativeEvent.isComposing || !found.length) return;
    const last = found.length - 1;
    const current = Math.min(active, last);
    const next = event.key === 'ArrowDown' ? (current === last ? 0 : current + 1) : event.key === 'ArrowUp' ? (current ? current - 1 : last) : -1;
    if (next >= 0) setActive(next);
    else if (event.key === 'Enter') run(selected);
    else return;
    event.preventDefault();
  }
  return (
    <dialog ref={dialog} className="command-palette" aria-label={tr('palette:title')} onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === dialog.current) close(); }}>
      <div className="palette-field">
        <Search aria-hidden="true" />
        <input type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" autoComplete="off" spellCheck={false}
          aria-label={tr('palette:placeholder')} aria-activedescendant={selected && `palette-${selected.id}`} placeholder={tr('palette:placeholder')}
          maxLength={300} value={query} onKeyDown={keyDown} onChange={(event) => { setQuery(event.target.value); setActive(0); }} />
      </div>
      <div id="palette-list" className="palette-list" role="listbox" aria-label={tr('palette:title')} ref={list}>
        {found.map((command, index) => (
          <Fragment key={command.id}>
            {command.group !== found[index - 1]?.group && <div className="palette-group" role="presentation">{tr(`palette:group_${command.group}`)}</div>}
            <div id={`palette-${command.id}`} role="option" aria-selected={command === selected} onPointerMove={() => setActive(index)} onClick={() => run(command)}>
              <span>{command.label}</span>{command.detail && <small>{command.detail}</small>}
            </div>
          </Fragment>
        ))}
      </div>
      {!found.length && <p className="palette-none muted">{tr('palette:none')}</p>}
      <p className="palette-hint"><span aria-hidden="true">{tr('palette:hint')}</span>
        <span className="palette-count" role="status">{query.trim() && tr('palette:results').replace('{count}', String(found.length))}</span></p>
    </dialog>
  );
}
