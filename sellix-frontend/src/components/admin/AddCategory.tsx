import { useState } from 'react';
import { toast } from 'react-toastify';
import api from '../../api/axios';

function AddCategory() {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const handleAdd = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await api.post('/admin/add-category', { name: name.trim() });
      setName('');
      toast.success('Categorie adăugată.');
    } catch { toast.error('Categoria nu a fost adăugată.'); }
    finally { setBusy(false); }
  };
  return <div>
    <h2 className="text-lg font-semibold mb-2">Adaugă o categorie</h2>
    <input type="text" value={name} onChange={event => setName(event.target.value)} placeholder="Numele categoriei" className="border p-2 rounded w-full mb-2" />
    <button disabled={busy || !name.trim()} onClick={handleAdd} className="bg-blue-500 text-white px-4 py-1 rounded hover:bg-blue-600">Adaugă</button>
  </div>;
}
export default AddCategory;
