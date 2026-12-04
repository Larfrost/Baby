import { useState } from 'react';
import { COLORS, useApp } from '../lib/store';
import { Field, Seg, Sheet, SheetHeader } from './ui';
import type { Profile } from '../types';

export function ProfileSheet({ id }: { id?: string }) {
  const { state, profile, updateProfile, deleteProfile, addProfile, closeSheet, showToast, openSheet } = useApp();
  const pr = state.profiles.find((p) => p.id === id) || profile;
  const [name, setName] = useState(pr.name);
  const [birth, setBirth] = useState(pr.birth);
  const [gender, setGender] = useState<Profile['gender']>(pr.gender);
  const [color, setColor] = useState(pr.color);

  return (
    <Sheet onClose={closeSheet}>
      <SheetHeader title="Профиль малыша" onClose={closeSheet} />
      <Field label="Имя" first>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
      </Field>
      <Field label="Дата рождения">
        <input type="date" value={birth} onChange={(e) => setBirth(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
      </Field>
      <Field label="Пол">
        <Seg value={gender} onChange={setGender} options={[['unknown', 'Не указан'], ['girl', 'Девочка'], ['boy', 'Мальчик']]} />
      </Field>
      <Field label="Цвет профиля">
        <div className="flex flex-wrap gap-2.5">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className="h-10 w-10 rounded-xl"
              style={{ background: c, outline: color === c ? '3px solid var(--text)' : 'none', outlineOffset: 2 }}
              aria-label={c}
            />
          ))}
        </div>
      </Field>
      <div className="mt-5 flex gap-2.5">
        {state.profiles.length > 1 && (
          <button
            className="danger"
            onClick={() => {
              if (!confirm('Удалить профиль и все его записи?')) return;
              deleteProfile(pr.id);
              closeSheet();
              showToast('Профиль удалён');
            }}
          >
            Удалить
          </button>
        )}
        <button
          className="primary"
          onClick={() => {
            updateProfile(pr.id, { name: name.trim() || 'Малыш', birth, gender, color });
            closeSheet();
            showToast('Профиль сохранён');
          }}
        >
          Сохранить
        </button>
      </div>
      <button
        className="ghost mt-2.5 w-full"
        onClick={() => {
          const nid = addProfile();
          openSheet({ kind: 'profile', id: nid });
        }}
      >
        + Добавить ещё ребёнка
      </button>
    </Sheet>
  );
}

export function WelcomeSheet() {
  const { profile, updateProfile, setSettings, closeSheet } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [birth, setBirth] = useState('');
  const [gender, setGender] = useState<Profile['gender']>('unknown');

  const finish = (skip?: boolean) => {
    if (!skip) updateProfile(profile.id, { name: name.trim() || 'Малыш', birth, gender });
    setSettings({ onboarded: true });
    closeSheet();
  };

  return (
    <Sheet onClose={() => finish(true)}>
      {step === 0 ? (
        <div className="py-2 text-center">
          <div className="text-6xl">👶</div>
          <div className="h1 mt-3">Добро пожаловать в «Малыш»</div>
          <p className="hint mt-2">
            Записывайте кормления, сон и подгузники в одно касание, следите за ростом и развитием, получайте прогноз следующего сна и
            успокаивающие звуки. Все данные хранятся только на вашем устройстве.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-left text-[13px] font-semibold">
            {['⏱ Таймеры кормления и сна', '🌙 Прогноз следующего сна', '📈 Кривые роста ВОЗ', '🏅 Вехи развития', '💉 Календарь прививок', '🎧 Белый шум и колыбельные'].map((t) => (
              <div key={t} className="stat !p-2.5">
                {t}
              </div>
            ))}
          </div>
          <button className="primary mt-5" onClick={() => setStep(1)}>
            Начать
          </button>
          <button className="ghost mt-2 w-full" onClick={() => finish(true)}>
            Пропустить
          </button>
        </div>
      ) : (
        <div>
          <SheetHeader title="Расскажите о малыше" sub="Дата рождения нужна для прогноза сна, вех, прививок и советов" />
          <Field label="Имя" first>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Как зовут малыша?" maxLength={30} />
          </Field>
          <Field label="Дата рождения">
            <input type="date" value={birth} onChange={(e) => setBirth(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
          </Field>
          <Field label="Пол (для графиков роста)">
            <Seg value={gender} onChange={setGender} options={[['unknown', 'Не указан'], ['girl', 'Девочка'], ['boy', 'Мальчик']]} />
          </Field>
          <button className="primary mt-5" onClick={() => finish()}>
            Готово 🎉
          </button>
        </div>
      )}
    </Sheet>
  );
}
