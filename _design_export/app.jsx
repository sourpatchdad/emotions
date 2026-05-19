// App.jsx — Feelings Wheel main app
// Expects window.React, window.Wheel, window.EMOTIONS, window.useTweaks (optional)

const { useState, useEffect, useMemo, useRef, useCallback } = React;

function App() {
  const [direction, setDirection] = useState('inside-out');
  const [selections, setSelections] = useState({ core: null, nuance: null, symptom: null });
  const [hover, setHover] = useState(null); // { ring, seg } | null
  const [rotation, setRotation] = useState(0);
  const [logged, setLogged] = useState(false);

  // Tweaks panel — lets the user jump between the three required prototype states
  const tweakDefaults = /*EDITMODE-BEGIN*/{
    "state": "initial",
    "direction": "inside-out"
  }/*EDITMODE-END*/;
  const tweaks = window.useTweaks(tweakDefaults);
  const t = tweaks[0];
  const setT = tweaks[1];

  // Apply tweak-driven state changes
  useEffect(() => {
    if (!t) return;
    if (t.direction && t.direction !== direction) {
      setDirection(t.direction);
      setSelections({ core: null, nuance: null, symptom: null });
      setHover(null);
      setLogged(false);
    }
  }, [t && t.direction]);

  useEffect(() => {
    if (!t || !t.state) return;
    setLogged(false);
    if (t.state === 'initial') {
      setSelections({ core: null, nuance: null, symptom: null });
      setHover(null);
    } else if (t.state === 'mid') {
      if (direction === 'inside-out') {
        // Joy -> first nuance (Excited) selected? Brief says "one ring selected and collapsed"
        // We pick a core only, leaving the middle ring active.
        setSelections({ core: 0, nuance: null, symptom: null });
      } else {
        // outside-in: choose a symptom only
        setSelections({ core: null, nuance: null, symptom: 0 });
      }
      setHover(null);
    } else if (t.state === 'done') {
      // Need a fully-chosen branch. Pick Joy -> Excited -> Racing Heart for inside-out
      // For outside-in, walk backward from Racing Heart.
      const cIdx = 0; // Joy
      const nuanceList = window.EMOTIONS[cIdx].children;
      const nIdx = 0; // Excited
      const symList = nuanceList[nIdx].symptoms;
      const sIdx = 0; // Racing Heart
      // We need global indices for nuance & symptom
      const segs = window.WheelGeometry.buildSegments(window.EMOTIONS);
      const globalNuance = segs.nuance.findIndex((n) => n.parent === cIdx && n.idx === nIdx);
      const globalSymptom = segs.symptom.findIndex((s) => s.parent === globalNuance && s.idx === sIdx);
      setSelections({ core: cIdx, nuance: globalNuance, symptom: globalSymptom });
      setHover(null);
    }
  }, [t && t.state]);

  // Derive stage (what ring is "active") from direction + selections
  const stage = useMemo(() => {
    if (direction === 'inside-out') {
      if (selections.core == null) return 'core';
      if (selections.nuance == null) return 'nuance';
      if (selections.symptom == null) return 'symptom';
      return 'done';
    } else {
      if (selections.symptom == null) return 'symptom';
      if (selections.nuance == null) return 'nuance';
      if (selections.core == null) return 'core';
      return 'done';
    }
  }, [direction, selections]);

  // Build content for top panel — show hover (if any) else most-recent selection
  const focus = useMemo(() => {
    if (hover && hover.seg) return { ring: hover.ring, seg: hover.seg };
    // last selection in stage order
    const segs = window.WheelGeometry.buildSegments(window.EMOTIONS);
    if (direction === 'inside-out') {
      if (selections.symptom != null) return { ring: 'symptom', seg: segs.symptom[selections.symptom] };
      if (selections.nuance  != null) return { ring: 'nuance',  seg: segs.nuance[selections.nuance] };
      if (selections.core    != null) return { ring: 'core',    seg: segs.core[selections.core] };
    } else {
      if (selections.core    != null) return { ring: 'core',    seg: segs.core[selections.core] };
      if (selections.nuance  != null) return { ring: 'nuance',  seg: segs.nuance[selections.nuance] };
      if (selections.symptom != null) return { ring: 'symptom', seg: segs.symptom[selections.symptom] };
    }
    return null;
  }, [hover, selections, direction]);

  function onPick(ringName, seg) {
    setSelections((s) => {
      const next = { ...s };
      if (ringName === 'core')    next.core    = seg.idx;
      if (ringName === 'nuance')  next.nuance  = seg.globalIdx;
      if (ringName === 'symptom') next.symptom = seg.globalIdx;
      return next;
    });
    setHover(null);
    // sync tweak panel state hint
    if (setT) {
      // Don't override 'initial' / 'mid' / 'done' from the user explicitly
      // Skip — we let the user freely advance
    }
  }
  function onHover(ringName, seg) {
    if (seg == null) {
      setHover(null);
    } else {
      setHover({ ring: ringName, seg });
    }
  }

  function reset() {
    setSelections({ core: null, nuance: null, symptom: null });
    setHover(null);
    setLogged(false);
    if (setT) setT('state', 'initial');
  }
  function back() {
    setSelections((s) => {
      const n = { ...s };
      if (direction === 'inside-out') {
        if (n.symptom != null) n.symptom = null;
        else if (n.nuance != null) n.nuance = null;
        else if (n.core != null) n.core = null;
      } else {
        if (n.core != null) n.core = null;
        else if (n.nuance != null) n.nuance = null;
        else if (n.symptom != null) n.symptom = null;
      }
      return n;
    });
    setLogged(false);
  }

  const isDone = stage === 'done';

  // Top panel content
  let topLabel = '';
  let topBlurb = '';
  let topKicker = '';
  if (focus) {
    topLabel = focus.seg.name;
    topBlurb = focus.seg.blurb || '';
    topKicker = focus.ring === 'core' ? 'Core emotion'
              : focus.ring === 'nuance' ? 'Nuanced feeling'
              : 'Body signal';
  } else {
    if (direction === 'inside-out') {
      topLabel = 'How do you feel?';
      topBlurb = 'Tap a core emotion to begin. You can spin the wheel by dragging.';
      topKicker = 'Start inside';
    } else {
      topLabel = 'What do you notice in your body?';
      topBlurb = 'Tap a body signal on the outer ring. You can spin the wheel by dragging.';
      topKicker = 'Start outside';
    }
  }

  // Breadcrumb of chosen labels for the "done" state
  const segsBuilt = useMemo(() => window.WheelGeometry.buildSegments(window.EMOTIONS), []);
  const crumb = {
    core: selections.core != null ? segsBuilt.core[selections.core].name : null,
    nuance: selections.nuance != null ? segsBuilt.nuance[selections.nuance].name : null,
    symptom: selections.symptom != null ? segsBuilt.symptom[selections.symptom].name : null,
  };

  return (
    <div className="phone">
      <div className="phone-inner">

        {/* Direction toggle */}
        <div className="dir-toggle" role="tablist">
          <button
            role="tab"
            aria-selected={direction === 'inside-out'}
            className={"dir-btn " + (direction === 'inside-out' ? 'on' : '')}
            onClick={() => { setDirection('inside-out'); reset(); if (setT) setT('direction', 'inside-out'); }}
          >Start with how you feel</button>
          <button
            role="tab"
            aria-selected={direction === 'outside-in'}
            className={"dir-btn " + (direction === 'outside-in' ? 'on' : '')}
            onClick={() => { setDirection('outside-in'); reset(); if (setT) setT('direction', 'outside-in'); }}
          >Start with what you notice</button>
        </div>

        {/* Content panel */}
        <div className={"panel " + (isDone ? 'panel-done' : '')}>
          <div className="kicker">{topKicker}</div>
          <div className="label">{topLabel}</div>
          <div className="blurb">{topBlurb}</div>

          {isDone && (
            <div className="summary">
              <div className="summary-row">
                <span className="summary-tag">Feeling</span>
                <span className="summary-val">{crumb.core} · {crumb.nuance}</span>
              </div>
              <div className="summary-row">
                <span className="summary-tag">In the body</span>
                <span className="summary-val">{crumb.symptom}</span>
              </div>
              <button
                className={"log-btn " + (logged ? 'logged' : '')}
                onClick={() => setLogged(true)}
                disabled={logged}
              >{logged ? 'Logged ✓' : 'Log this'}</button>
            </div>
          )}

          {/* Stage indicator + back button */}
          <div className="meta">
            <div className="dots">
              <span className={"dot " + (stage === 'core' || (direction === 'outside-in' && selections.symptom != null && selections.nuance != null && stage === 'core') ? 'on' : (selections.core != null ? 'filled' : ''))}></span>
              <span className={"dot " + (stage === 'nuance' ? 'on' : (selections.nuance != null ? 'filled' : ''))}></span>
              <span className={"dot " + (stage === 'symptom' ? 'on' : (selections.symptom != null ? 'filled' : ''))}></span>
            </div>
            {(selections.core != null || selections.nuance != null || selections.symptom != null) && !isDone && (
              <button className="back" onClick={back} aria-label="Back">Back</button>
            )}
            {isDone && (
              <button className="back" onClick={reset} aria-label="Start over">Start over</button>
            )}
          </div>
        </div>

        {/* The wheel */}
        <div className="wheel-wrap">
          <window.Wheel
            emotions={window.EMOTIONS}
            direction={direction}
            selections={selections}
            stage={stage}
            onPick={onPick}
            onHover={onHover}
            rotation={rotation}
            setRotation={setRotation}
          />
        </div>

      </div>

      {/* Tweaks panel — owns state from this App via lifted t/setT */}
      <window.TweaksPanel title="Tweaks">
        <window.TweakSection title="Prototype state" subtitle="Jump to each required screen">
          <window.TweakRadio
            label="State"
            value={t.state}
            onChange={(v) => setT('state', v)}
            options={[
              { value: 'initial', label: 'Initial' },
              { value: 'mid', label: 'Mid-flow' },
              { value: 'done', label: 'Complete' },
            ]}
          />
        </window.TweakSection>
        <window.TweakSection title="Direction" subtitle="Which ring is the entry point">
          <window.TweakRadio
            label="Start from"
            value={t.direction}
            onChange={(v) => setT('direction', v)}
            options={[
              { value: 'inside-out', label: 'Inside out' },
              { value: 'outside-in', label: 'Outside in' },
            ]}
          />
        </window.TweakSection>
      </window.TweaksPanel>
    </div>
  );
}

window.App = App;
