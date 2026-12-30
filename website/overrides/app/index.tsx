/** The website's front page: a flight over Lebanon, from golden hour into the night. */
import { Redirect, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProtectedPhoto, watermarkText } from '@/components/Photo';
import { formatPrice } from '@/components/ui';
import { isRTL, t, tJoin } from '@/i18n';
import { CATEGORIES, placesIn } from '@/lib/categories';
import { SNAPSPOTTER_INSTAGRAM, openInstagram } from '@/lib/contact';
import { HERO_PLACES, heroFirst } from '@/lib/heroPlaces';
import { placeThumb } from '@/lib/images';
import { placeName, placeText } from '@/lib/localized';
import { photosLast, proFirst } from '@/lib/rating';
import { useStore } from '@/store/AppStore';
import type { Place } from '@/types';
import '../../lib/home/home.css';
import { startHome, warmHome, type HomeMotion } from '../../lib/home/motion';
import { FIRST_PLACE, NOT_IN_FRONT } from '../../lib/front';
import { PLAY_URL } from '../../lib/links';
import { useWide } from '../../lib/layout';
import { say } from '../../lib/strings';

declare global {
  interface Window {
    __iris?: { open: () => void; opening: Promise<void>; through: (then: () => void) => void };
  }
}

/** Links that close the shutter, change the page behind it, and open again. */
function Go({ href, shutter, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; shutter?: boolean }) {
  return (
    <a
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        const go = () => router.push(href as never);
        if (shutter && window.__iris) window.__iris.through(go);
        else go();
      }}
    />
  );
}

/** Words rise one after the other. Whole words only: Arabic letters must stay joined. */
function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((w, i) => (
        <React.Fragment key={i}>
          <span className="w" style={{ '--i': i } as React.CSSProperties}><span>{w}</span></span>{' '}
        </React.Fragment>
      ))}
    </>
  );
}

const COVERED = ['apartments', 'chalets', 'gardens', 'hotels', 'rooftops', 'unique', 'villas', 'vineyards'];

export default function Home() {
  const { user, places, photographers, studios } = useStore();
  const wide = useWide();
  const root = useRef<HTMLDivElement>(null);
  const motion = useRef<HomeMotion | null>(null);
  const [calm, setCalm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

  const shown = useMemo(() => heroFirst(places, [FIRST_PLACE, ...HERO_PLACES.filter((id) => id !== FIRST_PLACE)]).filter((p) => p.images[0] && p.exactLocationVisible), [places]);
  // The owner's place first; then from south to north, so the flight moves in one direction.
  const stops = useMemo(() => [...shown.slice(0, 1), ...shown.slice(1, 5).sort((a, b) => a.coords.latitude - b.coords.latitude)], [shown]);
  const kinds = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const own = c.key === 'studios' ? studios.find((s) => s.images[0])?.images[0] : heroFirst(placesIn(c.key, places)).find((p) => p.images[0]);
        const image = COVERED.includes(c.key) ? `/vendor/home/categories/${c.key}.jpg` : typeof own === 'string' ? own : own ? placeThumb(own.images[0]) : undefined;
        return { key: c.key, image };
      }).filter((c) => c.image && c.key !== 'studios'),
    [places, studios],
  );
  const pros = useMemo(() => photosLast(proFirst(photographers), (p) => p.portfolio.length > 0).filter((p) => p.portfolio[0]).slice(0, 4), [photographers]);
  const rooms = useMemo(() => proFirst(studios).filter((s) => s.images[0] && !NOT_IN_FRONT.has(s.id)).slice(0, pros.length ? 4 - Math.min(3, pros.length) : 3), [studios, pros.length]);

  // The shutter opens at once on the evening sky and the title; the 3D land fades in behind them.
  useEffect(() => {
    window.__iris?.open();
    if (!calm) warmHome();
  }, [calm]);

  // How many screens of scrolling the flight takes. A finger throws the page far, so phones get more room per photo.
  const screens = 1 + (stops.length + 1) * (wide ? 1.4 : 1.8);

  // Owner, 30 Dec 2026: people must see that swiping up goes from place to place. A tap on the sign does it too.
  const finger = useMemo(() => matchMedia('(pointer: coarse)').matches, []);
  const next = () => {
    const el = root.current;
    if (!el) return;
    const step = ((screens - 1) * el.clientHeight) / (stops.length + 1);
    const to = Math.round(el.scrollTop / step) + 1;
    el.scrollTo({ top: to > stops.length + 1 ? screens * el.clientHeight : to * step, behavior: 'smooth' });
  };

  // The sign comes by itself when someone stops at a photo, and goes as soon as they swipe.
  const cue = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || calm) return;
    let timer = 0;
    const wait = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(() => cue.current?.classList.add('show'), ms);
    };
    const moved = () => {
      cue.current?.classList.remove('show');
      wait(1100);
    };
    void window.__iris?.opening.then(() => wait(900));
    el.addEventListener('scroll', moved, { passive: true });
    return () => {
      clearTimeout(timer);
      el.removeEventListener('scroll', moved);
    };
  }, [calm]);

  const key = shown.map((p) => p.id).join();
  const ready = shown.length > 0;
  useEffect(() => {
    if (!root.current) return;
    if (calm || !ready) return;
    const others = shown.filter((p) => !stops.includes(p)).slice(0, wide ? 9 : 4);
    const card = (p: Place) => ({ id: p.id, url: p.images[0].url, thumb: placeThumb(p.images[0]) ?? p.images[0].url, lat: p.coords.latitude, lng: p.coords.longitude });
    let left = false;
    let stop: (() => void) | undefined;
    void startHome({
      root: root.current,
      cards: [...stops, ...others].map(card),
      stops: stops.length,
      pins: places.filter((p) => p.exactLocationVisible).map((p) => ({ lat: p.coords.latitude, lng: p.coords.longitude })),
      rtl: isRTL,
      phone: !wide,
      onPlace: (id) => window.__iris?.through(() => router.push(`/place/${id}`)),
      onFail: () => setCalm(true),
    }).then((m) => {
      if (left) return m.dispose();
      motion.current = m;
      stop = m.dispose;
    });
    return () => {
      left = true;
      motion.current = null;
      stop?.();
    };
    // Places arrive once; the scene is rebuilt only when the list itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, calm, wide, ready]);

  // Nothing is drawn while another page is open on top.
  useFocusEffect(useCallback(() => {
    motion.current?.setVisible(true);
    return () => motion.current?.setVisible(false);
  }, []));

  if (user?.verified && !user.roles.length) return <Redirect href="/role" />;
  const shot = (p?: Place) => (calm && p ? ({ '--shot': `url("${p.images[0].url}")` } as React.CSSProperties) : undefined);

  return (
    <div ref={root} className={calm ? 'home calm' : 'home'} dir={isRTL ? 'rtl' : 'ltr'} tabIndex={-1}>
      <section className="flight" style={calm ? undefined : { height: `${screens * 100}%`, '--n': screens } as React.CSSProperties}>
        <div className="stage">
          <canvas aria-hidden="true" />
          <div className="say opening now" style={shot(shown[0])}>
            <h1><Words text={say('hero_title')} /></h1>
            <div className="do soft">
              <div className="find">
                <Go className="btn search" href="/search">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" /><path d="M13 13l5 5" /></svg>
                  {say('search')}
                </Go>
                <Go className="btn map" href="/map" shutter>{say('open_map')}</Go>
              </div>
              {shown[0]?.images[0].author ? <span className="hint">{[tJoin([shown[0].region]), say('photo', { name: shown[0].images[0].author })].join(' · ')}</span> : null}
            </div>
          </div>
          {stops.map((p) => (
            <article key={p.id} className="say stop" style={shot(p)}>
              <h2><Words text={placeName(p)} /></h2>
              <p className="soft">{[tJoin([p.region]), formatPrice(p.price)].join(' · ')}</p>
              <p className="about soft">{firstSentence(placeText(p, 'description') ?? '')}</p>
              <Go className="btn light soft" href={`/place/${p.id}`} shutter aria-label={`${say('see_place')}: ${placeName(p)}`}>{say('see_place')}</Go>
              {p.images[0].author ? <p className="credit soft">{[say('photo', { name: p.images[0].author }), p.images[0].license].filter(Boolean).join(' · ')}</p> : null}
            </article>
          ))}
          {ready ? (
            <div className="say night">
              <h2><Words text={say('all_title', { n: places.length })} /></h2>
              <p className="soft">{say('all_text')}</p>
              <Go className="btn soft" href="/map" shutter>{say('open_map')}</Go>
            </div>
          ) : null}
          {calm ? null : (
            <button ref={cue} type="button" className="cue" onClick={next} aria-label={say(finger ? 'swipe_up' : 'scroll_down')}>
              <svg width="26" height="44" viewBox="0 0 26 44" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 42V3M3.5 12.5L13 3l9.5 9.5" /></svg>
              <span>{say(finger ? 'swipe' : 'scroll')}</span>
            </button>
          )}
        </div>
      </section>

      {kinds.length > 4 ? (
        <section className="kinds">
          <header>
            <h2 className="rise"><Words text={say('kinds_title')} /></h2>
            <p>{say('kinds_text')}</p>
          </header>
          <div className="ring" role="group" aria-label={t('categories.title')}>
            <div className="drum">
              {kinds.map((c) => (
                <Go key={c.key} href={`/category/${c.key}`} shutter draggable={false} style={{ backgroundImage: `url("${c.image}")` }}>
                  <span>{t(`categories.${c.key}`)}</span>
                </Go>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {pros.length + rooms.length ? (
        <section className="people">
          <div className="head">
            <h2 className="rise"><Words text={say('people_title')} /></h2>
            <Go href="/photographers">{say('see_all_pros')}</Go>
          </div>
          <div className="row">
            {pros.map((p) => (
              <Go key={p.id} href={`/photographer/${p.id}`} shutter className="person">
                <span className="shot"><ProtectedPhoto uri={p.portfolio[0]} watermark={watermarkText(p.watermark, p.name)} style={{ width: '100%', aspectRatio: 0.8 }} /></span>
                <div className="name">{p.name}</div>
                <div className="what">{tJoin(p.specialties.slice(0, 2))}</div>
              </Go>
            ))}
            {rooms.map((s) => (
              <Go key={s.id} href={`/studio/${s.id}`} shutter className="person">
                <span className="shot"><ProtectedPhoto uri={s.images[0]} watermark={null} style={{ width: '100%', aspectRatio: 0.8 }} /></span>
                <div className="name">{s.name}</div>
                <div className="what">{tJoin([s.region])}</div>
              </Go>
            ))}
          </div>
        </section>
      ) : null}

      <section className="dawn">
        <div className="two">
          <div>
            <h2 className="rise"><Words text={say('pro_title')} /></h2>
            <p>{say('pro_text')}</p>
            <Go className="btn" href={user?.verified ? '/account' : '/signup'}>{say('pro_button')}</Go>
          </div>
          <div>
            <h2 className="rise"><Words text={say('app_title')} /></h2>
            <p>{say('app_text')}</p>
            <a className="btn light" href={PLAY_URL} target="_blank" rel="noopener">{say('get_android')}</a>
          </div>
        </div>
        <footer>
          <small>{say('rights', { year: new Date().getFullYear() })} · {say('relief')}</small>
          <Go href="/guide">{t('guide.title')}</Go>
          <Go href="/help">{t('tabs_account.help')}</Go>
          <Go href="/legal/privacy">{t('legal.privacy')}</Go>
          <Go href="/legal/terms">{t('legal.terms')}</Go>
          <a href={`https://www.instagram.com/${SNAPSPOTTER_INSTAGRAM}`} onClick={(e) => { e.preventDefault(); void openInstagram(SNAPSPOTTER_INSTAGRAM); }}>Instagram</a>
        </footer>
      </section>
    </div>
  );
}

const firstSentence = (s: string) => /^.{20,170}?[.!؟?](?=\s|$)/.exec(s)?.[0] ?? (s.length > 170 ? `${s.slice(0, 160).trimEnd()}…` : s);
