import React, { createContext, useContext, useState } from 'react';

const Ctx = createContext(null);

export function DatasetProvider({ children }) {
  const [ds, setDs] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cxip_ds') || 'null'); }
    catch { return null; }
  });

  const select = (d) => {
    setDs(d);
    if (d) localStorage.setItem('cxip_ds', JSON.stringify(d));
    else   localStorage.removeItem('cxip_ds');
  };

  return <Ctx.Provider value={{ activeDataset: ds, selectDataset: select }}>{children}</Ctx.Provider>;
}

export const useDataset = () => useContext(Ctx);
