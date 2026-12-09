import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAdmin } from './store.jsx';
import { Drawer, Status, useToast } from './ui.jsx';
import { move as moveItem, slugify } from '../lib/util.js';

// One list page used for projects, services and journal posts: search, edit panel,
// reorder, and delete with undo.
export default function ManageList({
  collection, title, intro, noun, plural, addLabel, addAt = 'start', blank, renderForm,
  thumb, sub, meta, searchText, emptyBody, headerExtra, editPage,
}) {
  const { doc, save } = useAdmin();
  const toast = useToast();
  const items = doc[collection];
  const [editing, setEditing] = useState(null); // item | null
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState('');

  const filtered = q.trim() ? items.filter((i) => searchText(i).toLowerCase().includes(q.trim().toLowerCase())) : items;

  const upsert = async (raw) => {
    // New items get their web address from the title the first time they are saved.
    const item = raw.id.startsWith('new-') ? { ...raw, id: slugify(raw.title) } : raw;
    await save((d) => {
      const i = d[collection].findIndex((x) => x.id === item.id);
      if (i >= 0) d[collection][i] = item;
      else addAt === 'start' ? d[collection].unshift(item) : d[collection].push(item);
    });
    setEditing(null);
    setDirty(false);
    toast({ message: `${cap(noun)} saved.` });
  };

  const remove = async (item) => {
    const index = items.findIndex((x) => x.id === item.id);
    try {
      await save((d) => {
        d[collection] = d[collection].filter((x) => x.id !== item.id);
      });
    } catch (e) {
      return toast({ kind: 'error', message: `Could not delete “${item.title || noun}”. ${e.message}` });
    }
    toast({
      message: `${cap(noun)} “${item.title || 'Untitled'}” deleted.`,
      action: {
        label: 'Undo',
        onClick: () =>
          save((d) => {
            if (!d[collection].some((x) => x.id === item.id)) d[collection].splice(Math.min(index, d[collection].length), 0, item);
          }).then(
            () => toast({ message: `${cap(noun)} “${item.title}” restored.` }),
            (e) => toast({ kind: 'error', message: `Could not restore it. ${e.message}` })
          ),
      },
    });
  };

  const move = async (item, delta) => {
    const from = items.findIndex((x) => x.id === item.id);
    try {
      await save((d) => {
        d[collection] = moveItem(d[collection], from, from + delta);
      });
      toast.announce(`${item.title} moved to position ${from + delta + 1} of ${items.length}.`);
    } catch (e) {
      toast({ kind: 'error', message: `Could not reorder. ${e.message}` });
    }
  };

  const close = () => {
    setEditing(null);
    setDirty(false);
  };
  const isNew = editing && !items.some((x) => x.id === editing.id);

  return (
    <>
      <div className="page-title">
        <div>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        <div className="row wrap">
          {headerExtra}
          {editPage ? (
            <Link className="btn-a primary" to={`${editPage}/new`}><Plus size={16} aria-hidden="true" /> {addLabel}</Link>
          ) : (
            <button type="button" className="btn-a primary" onClick={() => setEditing(blank())}>
              <Plus size={16} aria-hidden="true" /> {addLabel}
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <h2>No {plural} yet</h2>
          <p>{emptyBody}</p>
          {editPage ? (
            <Link className="btn-a primary" to={`${editPage}/new`}>{addLabel}</Link>
          ) : (
            <button type="button" className="btn-a primary" onClick={() => setEditing(blank())}>{addLabel}</button>
          )}
        </div>
      ) : (
        <>
          {items.length > 6 && (
            <div className="search">
              <Search size={16} aria-hidden="true" />
              <label className="sr-only" htmlFor="list-search">Search {plural}</label>
              <input id="list-search" className="input" type="search" placeholder={`Search ${plural}`} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="empty-state">
              <h2>No {plural} match “{q}”</h2>
              <p>Check the spelling or search for something shorter.</p>
              <button type="button" className="btn-a secondary" onClick={() => setQ('')}>Clear search</button>
            </div>
          ) : (
            <table className="list">
              <caption className="sr-only">{cap(plural)}</caption>
              <thead>
                <tr>
                  <th scope="col">{cap(noun)}</th>
                  <th scope="col">Details</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const idx = items.findIndex((x) => x.id === item.id);
                  const reorder = !q.trim();
                  const name = item.title || `Untitled ${noun}`;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="cell-main">
                          {thumb(item)}
                          <div>
                            <strong>{name}</strong>
                            <span>{sub(item)}</span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Details">{meta(item)}</td>
                      <td data-label="Status"><Status value={item.status} /></td>
                      <td>
                        <div className="row end">
                          {editPage ? (
                            <Link className="btn-a secondary sm" to={`${editPage}/${item.id}`}>
                              <Pencil size={14} aria-hidden="true" /> Edit<span className="sr-only"> {name}</span>
                            </Link>
                          ) : (
                            <button type="button" className="btn-a secondary sm" onClick={() => setEditing(structuredClone(item))}>
                              <Pencil size={14} aria-hidden="true" /> Edit<span className="sr-only"> {name}</span>
                            </button>
                          )}
                          {reorder && (
                            <>
                              <button type="button" className="icon-btn" aria-label={`Move ${name} up`} disabled={idx === 0} onClick={() => move(item, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
                              <button type="button" className="icon-btn" aria-label={`Move ${name} down`} disabled={idx === items.length - 1} onClick={() => move(item, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
                            </>
                          )}
                          <button type="button" className="icon-btn danger" aria-label={`Delete ${name}`} onClick={() => remove(item)}><Trash2 size={16} aria-hidden="true" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}

      {!editPage && (
      <Drawer open={Boolean(editing)} title={isNew ? addLabel : `Edit ${noun}`} dirty={dirty} onClose={close}>
        {editing && renderForm({ item: editing, onSave: upsert, onDirty: setDirty })}
      </Drawer>
      )}
    </>
  );
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
