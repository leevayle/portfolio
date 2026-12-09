import { useState } from 'react';
import { FileText, ImageIcon } from 'lucide-react';
import { useAdmin } from './store.jsx';
import ManageList from './ManageList.jsx';
import { CategoriesForm, CvForm, ProjectForm, ServiceForm } from './forms.jsx';
import { Drawer, useToast } from './ui.jsx';
import { ServiceIcon } from '../lib/icons.jsx';
import { formatBytes, formatDate, uid } from '../lib/util.js';

const Thumb = ({ src }) =>
  src ? <img className="thumb" src={src} alt="" /> : <span className="thumb empty"><ImageIcon size={18} aria-hidden="true" /></span>;

export function Projects() {
  const { doc, save } = useAdmin();
  const toast = useToast();
  const [cats, setCats] = useState(false);
  const [dirty, setDirty] = useState(false);
  const label = (id) => doc.categories.find((c) => c.id === id)?.label;
  const usage = {};
  doc.projects.forEach((p) => p.categories?.forEach((c) => (usage[c] = (usage[c] || 0) + 1)));

  return (
    <>
      <ManageList
        collection="projects"
        title="Projects"
        intro="The work shown in your portfolio grid. Drafts stay hidden until you publish them."
        noun="project"
        plural="projects"
        addLabel="Add project"
        blank={() => ({ id: `new-${uid()}`, title: '', subtitle: '', categories: [], image: '', images: [], summary: '', client: '', year: '', link: '', status: 'published' })}
        renderForm={(p) => <ProjectForm {...p} categories={doc.categories} />}
        thumb={(i) => <Thumb src={i.image} />}
        sub={(i) => i.subtitle || 'No type of work set'}
        meta={(i) => (i.categories?.length ? i.categories.map(label).filter(Boolean).join(', ') : 'No categories')}
        searchText={(i) => `${i.title} ${i.subtitle} ${i.client}`}
        emptyBody="Add your first project to start filling the portfolio grid on your site."
        headerExtra={<button type="button" className="btn-a secondary" onClick={() => setCats(true)}>Manage categories</button>}
      />
      <Drawer open={cats} title="Categories" dirty={dirty} onClose={() => { setCats(false); setDirty(false); }}>
        {cats && (
          <CategoriesForm
            categories={doc.categories}
            usage={usage}
            onDirty={setDirty}
            onSave={async (rows) => {
              await save((d) => { d.categories = rows; });
              setCats(false);
              setDirty(false);
              toast({ message: 'Categories saved.' });
            }}
          />
        )}
      </Drawer>
    </>
  );
}

export function Services() {
  return (
    <ManageList
      collection="services"
      title="Services"
      intro="What you offer, shown as the Core services section on your home page."
      noun="service"
      plural="services"
      addLabel="Add service"
      addAt="end"
      blank={() => ({ id: `new-${uid()}`, icon: 'sparkles', title: '', description: '', status: 'published' })}
      renderForm={(p) => <ServiceForm {...p} />}
      thumb={(i) => <span className="thumb icon"><ServiceIcon name={i.icon} size={22} /></span>}
      sub={() => ''}
      meta={(i) => <span className="clamp">{i.description}</span>}
      searchText={(i) => `${i.title} ${i.description}`}
      emptyBody="Add the services you offer so visitors know how you can help."
    />
  );
}

export function Journal() {
  return (
    <ManageList
      collection="posts"
      title="Journal"
      intro="Posts about your work and ideas. The Journal link appears in your site menu once one post is published."
      noun="post"
      plural="posts"
      addLabel="Add post"
      blank={() => ({ id: `new-${uid()}`, title: '', date: new Date().toISOString().slice(0, 10), cover: '', excerpt: '', body: '', status: 'published' })}
      editPage="/admin/journal"
      renderForm={() => null}
      thumb={(i) => <Thumb src={i.cover} />}
      sub={(i) => formatDate(i.date)}
      meta={(i) => (
        <span className="clamp">
          {i.excerpt || 'No summary'}
          {i.pending && <span className="badge" data-kind="draft" style={{ marginLeft: 8 }}>Unpublished changes</span>}
        </span>
      )}
      searchText={(i) => `${i.title} ${i.excerpt}`}
      emptyBody="Write your first post to start the Journal."
    />
  );
}

export function Cvs() {
  return (
    <ManageList
      collection="cvs"
      title="CV"
      intro="Upload a CV for each area of your work. Visitors pick one from the Download CV menu on your site. Only published versions with a file appear there."
      noun="CV"
      plural="CVs"
      addLabel="Add CV"
      addAt="end"
      blank={() => ({ id: `new-${uid()}`, title: '', description: '', fileId: '', fileName: '', size: 0, status: 'published' })}
      renderForm={(p) => <CvForm {...p} />}
      thumb={() => <span className="thumb icon"><FileText size={22} aria-hidden="true" /></span>}
      sub={(i) => i.description}
      meta={(i) => (i.fileId ? `${i.fileName} · ${formatBytes(i.size)}` : <span className="warn-text">No file uploaded</span>)}
      searchText={(i) => `${i.title} ${i.description} ${i.fileName}`}
      emptyBody="Add a CV version, such as Digital marketing or Software development, and upload its file."
    />
  );
}
