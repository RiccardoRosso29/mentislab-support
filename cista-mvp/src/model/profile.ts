import { create } from 'zustand';

/** il profilo locale: solo il nome con cui salutarti (resta in questo browser) */
const KEY = 'cista:profile';
type Profile = { name?: string };
const read = (): Profile => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Profile;
  } catch {
    return {};
  }
};
export const useProfile = create<Profile>(() => read());
export function setProfile(p: Profile) {
  const next = { ...useProfile.getState(), ...p };
  if (!next.name) delete next.name;
  useProfile.setState(next, true);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* archiviazione piena: il nome resta per questa visita */
  }
}
export const greeting = (h = new Date().getHours()) => (h < 5 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera');
