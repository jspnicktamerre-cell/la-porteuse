/* ===== LA PORTEUSE — ÉDITEUR 3D INTÉGRÉ SUR LA VRAIE CARTE (?editor=1) ===== */
(function () {
  if (!new URLSearchParams(location.search).has("editor")) return;

  function boot() {
    const LP = window.__LP;
    const SH = window.SH;
    if (!LP || !LP.G || !SH) {
      setTimeout(boot, 120);
      return;
    }
    const { G, Mesh, BoxGeo, BasicMat, Group } = LP;

    // 1. Charge la VRAIE carte Valsourd (chapitre 1)
    try {
      G.mode = "cine";
      G.skip = true;
      G.S.ch = 1;
      G.S.cp = null;
      G.ui?.show("title", false);
      G.ui?.cine(false);
      G.ui?.hud(false);
      G.herbier?.ferme?.();
      G.load(1);
      G.lou?.show?.(false);
      G.mode = "editor";
      G.fadeT = 0;
      if (SH.vmGroup) SH.vmGroup.visible = false;
      if (G.scene?.fog) G.scene.fog.density = 0;
      document.exitPointerLock?.();
    } catch (e) {
      console.error("[EDITOR] load error:", e);
    }

    // 2. Styles & masquage du HUD shooter
    const st = document.createElement("style");
    st.textContent = `
      #sh-hud,#sh-slots,#sh-minimap,#sh-touch,#sh-touch-bar,#sh-cross,#sh-round-pill,#sh-ammo,#sh-hp,#title,#pause,#modal,#hint,#dial,#tip,#hud,#sh-scope,#sh-dmg-arc,#sh-banner,#sh-boss,#sh-loadout,#sh-mp-panel,#sf-hud,#sf-kd,#sf-fx-btn,#sf-minimap,.scr,#sh-mp-btn,#sh-mp-open,#sh-title-mp,.sh-title-mp,.sh-mp-btn,#mp-open-btn{display:none!important;opacity:0!important;pointer-events:none!important}
      body > button:not(#lpe-root button){display:none!important}
      body{overflow:hidden!important;background:#0d1215!important;cursor:default!important}
      #lpe-root{position:fixed;inset:0;pointer-events:none;z-index:99999;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:12.5px;color:#f2f4f5}
      #lpe-root *{box-sizing:border-box}
      .lpe-glass{pointer-events:auto;background:rgba(14,18,22,0.84);border:1px solid rgba(255,255,255,0.12);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,0.42);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
      .lpe-top{position:fixed;top:12px;left:12px;right:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:none}
      .lpe-brand{display:flex;align-items:center;gap:8px;padding:7px 13px;font-weight:700}
      .lpe-brand i{width:8px;height:8px;border-radius:50%;background:#f4c150;box-shadow:0 0 10px #f4c150;display:block}
      .lpe-brand span{color:#9aa6ac;font-weight:500;font-size:11px;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,0.07)}
      .lpe-bar{display:flex;align-items:center;gap:5px;padding:4px}
      .lpe-btn{border:1px solid transparent;background:rgba(255,255,255,0.07);color:#f2f4f5;font-weight:600;font-size:11.5px;padding:6px 11px;border-radius:8px;cursor:pointer;transition:.14s;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
      .lpe-btn:hover{background:rgba(255,255,255,0.14);border-color:rgba(255,255,255,0.22)}
      .lpe-btn.on{background:rgba(244,193,80,0.2);border-color:rgba(244,193,80,0.6);color:#fff}
      .lpe-btn.gold{background:#f4c150;color:#141618;font-weight:700}
      .lpe-btn.gold:hover{filter:brightness(1.06)}
      .lpe-btn.red{color:#ff7b6b}
      .lpe-btn.red:hover{background:rgba(255,107,87,0.16);border-color:rgba(255,107,87,0.4)}
      .lpe-div{width:1px;height:20px;background:rgba(255,255,255,0.12);margin:0 2px}
      .lpe-insp{position:fixed;top:64px;right:12px;width:262px;padding:13px;display:none;flex-direction:column;gap:9px}
      .lpe-insp.on{display:flex}
      .lpe-insp-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .lpe-insp-head b{font-size:13px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .lpe-insp-head button{background:none;border:0;color:#9aa6ac;font-size:16px;cursor:pointer}
      .lpe-fld{display:flex;flex-direction:column;gap:3px}
      .lpe-fld label{font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#9aa6ac}
      .lpe-fld input{width:100%;padding:5px 7px;border-radius:7px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#fff;font-size:12px;outline:none}
      .lpe-fld input:focus{border-color:#f4c150}
      .lpe-r3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}
      .lpe-r2{display:grid;grid-template-columns:1fr 1fr;gap:5px}
      .lpe-nudge{display:grid;grid-template-columns:repeat(6,1fr);gap:3px}
      .lpe-nudge button{padding:4px 0;font-size:10.5px;border-radius:6px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.06);color:#fff;cursor:pointer;font-weight:700}
      .lpe-nudge button:hover{border-color:#f4c150}
      .lpe-outliner{position:fixed;top:64px;left:12px;width:242px;max-height:calc(100vh - 120px);padding:10px;display:none;flex-direction:column;gap:6px}
      .lpe-outliner.on{display:flex}
      .lpe-outliner input{padding:5px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#fff;font-size:11.5px;outline:none}
      .lpe-list{overflow-y:auto;display:flex;flex-direction:column;gap:2px;max-height:calc(100vh - 190px)}
      .lpe-row{padding:5px 7px;border-radius:6px;cursor:pointer;font-size:11px;color:#cfd6d9;display:flex;justify-content:space-between;align-items:center;gap:6px}
      .lpe-row:hover{background:rgba(255,255,255,0.08)}
      .lpe-row.on{background:rgba(244,193,80,0.2);color:#fff;font-weight:700}
      .lpe-row.del{opacity:.42;text-decoration:line-through}
      .lpe-bot{position:fixed;left:12px;bottom:12px;display:flex;align-items:center;gap:8px;pointer-events:none}
      .lpe-pill{padding:6px 11px;font-size:11px;color:#b8c2c7;font-weight:600}
      .lpe-pill b{color:#f4c150}
      #lpe-toast{position:fixed;top:60px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:99px;background:rgba(16,20,24,0.94);border:1px solid rgba(244,193,80,0.55);color:#fff;font-weight:600;font-size:12px;opacity:0;transition:.16s;pointer-events:none;z-index:100000}
      #lpe-toast.on{opacity:1}
    `;
    document.head.appendChild(st);

    // 3. UI flottante minimaliste
    const root = document.createElement("div");
    root.id = "lpe-root";
    root.innerHTML = `
      <div class="lpe-top">
        <div class="lpe-brand lpe-glass"><i></i> La Porteuse <span>Carte réelle · Valsourd</span></div>
        <div class="lpe-bar lpe-glass">
          <button class="lpe-btn on" id="lpe-b-out">Objets</button>
          <button class="lpe-btn" id="lpe-b-add-spawn">+ Spawn</button>
          <button class="lpe-btn" id="lpe-b-add-box">+ Bloc</button>
          <div class="lpe-div"></div>
          <button class="lpe-btn" id="lpe-b-undo" title="Annuler (Ctrl+Z)">↶ Annuler</button>
          <button class="lpe-btn" id="lpe-b-resetcam">Centrer</button>
        </div>
        <div class="lpe-bar lpe-glass">
          <button class="lpe-btn" id="lpe-b-play">Retour au jeu</button>
          <button class="lpe-btn gold" id="lpe-b-exp">Exporter edits.json</button>
        </div>
      </div>

      <aside class="lpe-outliner lpe-glass on" id="lpe-out">
        <input type="text" id="lpe-q" placeholder="Filtrer les objets 3D...">
        <div class="lpe-list" id="lpe-list"></div>
      </aside>

      <aside class="lpe-insp lpe-glass" id="lpe-insp">
        <div class="lpe-insp-head">
          <b id="lpe-name">Objet</b>
          <button id="lpe-close" title="Fermer">×</button>
        </div>
        <div class="lpe-r3">
          <div class="lpe-fld"><label>X</label><input type="number" id="lpe-x" step="0.5"></div>
          <div class="lpe-fld"><label>Y</label><input type="number" id="lpe-y" step="0.25"></div>
          <div class="lpe-fld"><label>Z</label><input type="number" id="lpe-z" step="0.5"></div>
        </div>
        <div class="lpe-nudge">
          <button data-dx="-1">-X</button><button data-dx="1">+X</button>
          <button data-dy="-0.5">-Y</button><button data-dy="0.5">+Y</button>
          <button data-dz="-1">-Z</button><button data-dz="1">+Z</button>
        </div>
        <div class="lpe-r2">
          <div class="lpe-fld"><label>Rotation Y°</label><input type="number" id="lpe-r" step="15"></div>
          <div class="lpe-fld"><label>Échelle</label><input type="number" id="lpe-s" step="0.1" min="0.1" max="5"></div>
        </div>
        <div class="lpe-r2">
          <button class="lpe-btn" id="lpe-dup" style="justify-content:center">Dupliquer</button>
          <button class="lpe-btn red" id="lpe-del" style="justify-content:center">Supprimer</button>
        </div>
        <button class="lpe-btn" id="lpe-drill" style="justify-content:center;display:none">Entrer (sous-objets)</button>
        <button class="lpe-btn" id="lpe-rst" style="justify-content:center">Réinitialiser</button>
      </aside>

      <div class="lpe-bot">
        <div class="lpe-pill lpe-glass" id="lpe-stat"><b>Clic G</b> sélectionner · <b>Clic D</b> tourner · <b>WASD/E/Q</b> voler · <b>Suppr</b> effacer</div>
      </div>
      <div id="lpe-toast"></div>
    `;
    document.body.appendChild(root);

    const toast = (m) => {
      const el = document.getElementById("lpe-toast");
      el.textContent = m; el.classList.add("on");
      clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("on"), 1700);
    };

    // 4. Indexation de TOUS les vrais objets 3D de G.scene (sans la caméra / viewmodel / ciel)
    const entries = [];
    const undoStack = [];
    const customSpawns = [];
    const addedObjects = [];

    function isIgnored(obj) {
      if (!obj) return true;
      if (obj === G.cam || obj === SH.vmGroup || obj === G.lou?.g) return true;
      if (obj.isLight || obj.isCamera) return true;
      let p = obj.parent;
      while (p) {
        if (p === G.cam || p === SH.vmGroup) return true;
        p = p.parent;
      }
      return false;
    }

    function getWorldBox(obj) {
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      let found = false;
      obj.updateWorldMatrix(true, true);
      obj.traverse(ch => {
        if (!ch.isMesh || !ch.geometry) return;
        if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox();
        const bb = ch.geometry.boundingBox;
        if (!bb) return;
        const m = ch.matrixWorld.elements;
        const corners = [
          [bb.min.x, bb.min.y, bb.min.z], [bb.max.x, bb.min.y, bb.min.z],
          [bb.min.x, bb.max.y, bb.min.z], [bb.max.x, bb.max.y, bb.min.z],
          [bb.min.x, bb.min.y, bb.max.z], [bb.max.x, bb.min.y, bb.max.z],
          [bb.min.x, bb.max.y, bb.max.z], [bb.max.x, bb.max.y, bb.max.z]
        ];
        for (const [cx, cy, cz] of corners) {
          const wx = m[0]*cx + m[4]*cy + m[8]*cz + m[12];
          const wy = m[1]*cx + m[5]*cy + m[9]*cz + m[13];
          const wz = m[2]*cx + m[6]*cy + m[10]*cz + m[14];
          if (wx < minX) minX = wx; if (wy < minY) minY = wy; if (wz < minZ) minZ = wz;
          if (wx > maxX) maxX = wx; if (wy > maxY) maxY = wy; if (wz > maxZ) maxZ = wz;
          found = true;
        }
      });
      if (!found) return null;
      return { minX, minY, minZ, maxX, maxY, maxZ, sx: maxX - minX, sy: maxY - minY, sz: maxZ - minZ };
    }

    function labelFor(obj, box, idx) {
      if (obj.userData?.editorLabel) return obj.userData.editorLabel;
      if (obj.name) return obj.name;
      const sx = box.sx.toFixed(1), sy = box.sy.toFixed(1), sz = box.sz.toFixed(1);
      if (box.sy > 10 && box.sx < 8) return `Clocher / Tour #${idx}`;
      if (box.sx > 50 || box.sz > 50) return `Terrain / Sol #${idx}`;
      if (box.sy > 4 && box.sx > 4 && box.sz > 4) return `Bâtiment #${idx} (${sx}×${sz})`;
      if (box.sy > 3 && box.sx < 2.5) return `Lampadaire / Arbre #${idx}`;
      if (obj.isGroup) return `Groupe #${idx} (${sx}×${sy}×${sz})`;
      return `Objet #${idx} (${sx}×${sy}×${sz})`;
    }

    function scanScene() {
      entries.length = 0;
      const push = (obj, depth = 0) => {
        if (isIgnored(obj)) return;
        const box = getWorldBox(obj);
        if (!box) return;
        // Descendre profondément pour que chaque poteau, caisse, arbre, porte, banc soit cliquable
        const kids = obj.children || [];
        if (kids.length > 0 && depth < 6 && !(obj.isMesh && kids.length === 0)) {
          let pushedChild = false;
          for (const ch of kids) {
            if (getWorldBox(ch)) { push(ch, depth + 1); pushedChild = true; }
          }
          if (pushedChild) return;
        }
        const id = entries.length;
        entries.push({
          id, obj, label: labelFor(obj, box, id),
          origPos: { x: obj.position.x, y: obj.position.y, z: obj.position.z },
          origRot: obj.rotation.y,
          origScale: { x: obj.scale.x, y: obj.scale.y, z: obj.scale.z },
          origVis: obj.visible,
          deleted: false, box, modified: false
        });
      };
      for (const ch of G.scene.children) push(ch, 0);
      renderOutliner();
    }

    // 5. Boîte de sélection VERTE 3D + surbrillance verte directe sur le mesh
    const selGroup = new Group();
    selGroup.visible = false;
    const selMat = new BasicMat({ color: "#2dff6e", depthTest: false, transparent: true, opacity: 0.96 });
    const bars = [];
    for (let i = 0; i < 12; i++) {
      const m = new Mesh(new BoxGeo(1, 1, 1), selMat);
      m.renderOrder = 9999;
      selGroup.add(m);
      bars.push(m);
    }
    G.scene.add(selGroup);

    let hiSaved = [];
    function clearHighlight() {
      for (const s of hiSaved) {
        try {
          if (s.mat.emissive && s.emissiveHex !== null) s.mat.emissive.setHex(s.emissiveHex);
          if (s.emissiveInt !== null) s.mat.emissiveIntensity = s.emissiveInt;
          if (s.mat.color && s.colorHex !== null) s.mat.color.setHex(s.colorHex);
          if (s.uColor) s.uColor.value.setHex(s.uColorHex);
          s.mat.needsUpdate = false;
        } catch (_) {}
      }
      hiSaved = [];
    }
    function applyHighlight(obj) {
      clearHighlight();
      if (!obj) return;
      obj.traverse(ch => {
        if (!ch.isMesh || !ch.material) return;
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        for (const mat of mats) {
          if (!mat || hiSaved.some(h => h.mat === mat)) continue;
          const rec = { mat, emissiveHex: null, emissiveInt: null, colorHex: null, uColor: null, uColorHex: null };
          if (mat.emissive && typeof mat.emissive.setHex === "function") {
            rec.emissiveHex = mat.emissive.getHex();
            rec.emissiveInt = mat.emissiveIntensity ?? 1;
            mat.emissive.setHex(0x2dff6e);
            mat.emissiveIntensity = 1.15;
          } else if (mat.color && typeof mat.color.setHex === "function") {
            rec.colorHex = mat.color.getHex();
            mat.color.setHex(0x2dff6e);
          } else if (mat.uniforms?.uCol?.value?.setHex) {
            rec.uColor = mat.uniforms.uCol;
            rec.uColorHex = mat.uniforms.uCol.value.getHex();
            mat.uniforms.uCol.value.setHex(0x2dff6e);
          }
          hiSaved.push(rec);
        }
      });
    }

    function updateSelBox(entry) {
      if (!entry || entry.deleted || !entry.obj.visible) { selGroup.visible = false; return; }
      const b = getWorldBox(entry.obj);
      if (!b) { selGroup.visible = false; return; }
      entry.box = b;
      const t = Math.max(0.08, Math.min(0.28, Math.max(b.sx, b.sy, b.sz) * 0.015));
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2, cz = (b.minZ + b.maxZ) / 2;
      const edges = [
        [cx, b.minY, b.minZ, b.sx, t, t], [cx, b.maxY, b.minZ, b.sx, t, t],
        [cx, b.minY, b.maxZ, b.sx, t, t], [cx, b.maxY, b.maxZ, b.sx, t, t],
        [b.minX, cy, b.minZ, t, b.sy, t], [b.maxX, cy, b.minZ, t, b.sy, t],
        [b.minX, cy, b.maxZ, t, b.sy, t], [b.maxX, cy, b.maxZ, t, b.sy, t],
        [b.minX, b.minY, cz, t, t, b.sz], [b.maxX, b.minY, cz, t, t, b.sz],
        [b.minX, b.maxY, cz, t, t, b.sz], [b.maxX, b.maxY, cz, t, t, b.sz]
      ];
      edges.forEach(([x, y, z, sx, sy, sz], i) => {
        bars[i].position.set(x, y, z);
        bars[i].scale.set(Math.max(0.05, sx), Math.max(0.05, sy), Math.max(0.05, sz));
      });
      selGroup.visible = true;
    }

    // 6. Sélection & Inspecteur
    let selected = null;
    function select(entry) {
      selected = entry;
      const insp = document.getElementById("lpe-insp");
      if (!entry) {
        clearHighlight();
        insp.classList.remove("on");
        selGroup.visible = false;
        renderOutliner();
        return;
      }
      applyHighlight(entry.obj);
      insp.classList.add("on");
      document.getElementById("lpe-name").textContent = entry.label;
      document.getElementById("lpe-x").value = +entry.obj.position.x.toFixed(2);
      document.getElementById("lpe-y").value = +entry.obj.position.y.toFixed(2);
      document.getElementById("lpe-z").value = +entry.obj.position.z.toFixed(2);
      document.getElementById("lpe-r").value = Math.round(entry.obj.rotation.y * 180 / Math.PI);
      document.getElementById("lpe-s").value = +entry.obj.scale.x.toFixed(2);
      const drillBtn = document.getElementById("lpe-drill");
      if (drillBtn) {
        const nKids = (entry.obj.children || []).filter(c => c.isMesh || c.isGroup).length;
        drillBtn.style.display = nKids > 1 ? "inline-flex" : "none";
        drillBtn.textContent = `Entrer (${nKids} sous-objets)`;
      }
      updateSelBox(entry);
      renderOutliner();
    }

    function snapshot(entry) {
      return {
        entry,
        pos: { x: entry.obj.position.x, y: entry.obj.position.y, z: entry.obj.position.z },
        rot: entry.obj.rotation.y,
        scale: { x: entry.obj.scale.x, y: entry.obj.scale.y, z: entry.obj.scale.z },
        vis: entry.obj.visible,
        deleted: entry.deleted
      };
    }

    function renderOutliner() {
      const q = (document.getElementById("lpe-q").value || "").toLowerCase();
      const list = document.getElementById("lpe-list");
      list.innerHTML = "";
      entries.forEach(e => {
        if (q && !e.label.toLowerCase().includes(q)) return;
        const row = document.createElement("div");
        row.className = "lpe-row" + (selected === e ? " on" : "") + (e.deleted ? " del" : "");
        row.innerHTML = `<span>${e.label}</span><small style="color:#88969c">${e.deleted ? "suppr." : ""}</small>`;
        row.onclick = () => {
          select(e);
          const b = getWorldBox(e.obj);
          if (b) {
            const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2, cz = (b.minZ + b.maxZ) / 2;
            const dist = Math.max(8, Math.min(35, Math.max(b.sx, b.sy, b.sz) * 1.6));
            camPos.x = cx + dist * 0.7; camPos.y = cy + dist * 0.55; camPos.z = cz + dist * 0.7;
            camYaw = Math.atan2(cx - camPos.x, cz - camPos.z);
            camPitch = -0.35;
          }
        };
        list.appendChild(row);
      });
    }
    document.getElementById("lpe-q").oninput = renderOutliner;

    const applyInsp = () => {
      if (!selected) return;
      undoStack.push(snapshot(selected));
      selected.obj.position.set(
        +document.getElementById("lpe-x").value || 0,
        +document.getElementById("lpe-y").value || 0,
        +document.getElementById("lpe-z").value || 0
      );
      selected.obj.rotation.y = (+document.getElementById("lpe-r").value || 0) * Math.PI / 180;
      const sc = Math.max(0.1, Math.min(5, +document.getElementById("lpe-s").value || 1));
      selected.obj.scale.set(sc, sc, sc);
      selected.modified = true;
      updateSelBox(selected);
    };
    ["lpe-x","lpe-y","lpe-z","lpe-r","lpe-s"].forEach(id => {
      document.getElementById(id).onchange = applyInsp;
      document.getElementById(id).oninput = () => {
        if (!selected) return;
        selected.obj.position.set(
          +document.getElementById("lpe-x").value || 0,
          +document.getElementById("lpe-y").value || 0,
          +document.getElementById("lpe-z").value || 0
        );
        selected.obj.rotation.y = (+document.getElementById("lpe-r").value || 0) * Math.PI / 180;
        const sc = Math.max(0.1, Math.min(5, +document.getElementById("lpe-s").value || 1));
        selected.obj.scale.set(sc, sc, sc);
        selected.modified = true;
        updateSelBox(selected);
      };
    });
    document.querySelectorAll(".lpe-nudge button").forEach(btn => {
      btn.onclick = () => {
        if (!selected) return;
        undoStack.push(snapshot(selected));
        selected.obj.position.x += +btn.dataset.dx || 0;
        selected.obj.position.y += +btn.dataset.dy || 0;
        selected.obj.position.z += +btn.dataset.dz || 0;
        selected.modified = true;
        select(selected);
      };
    });
    document.getElementById("lpe-drill").onclick = () => {
      if (!selected || !selected.obj.children?.length) return;
      const kids = selected.obj.children;
      let added = 0;
      for (const ch of kids) {
        const b = getWorldBox(ch);
        if (!b) continue;
        const id = entries.length;
        entries.push({
          id, obj: ch, label: `↳ ${labelFor(ch, b, id)}`,
          origPos: { x: ch.position.x, y: ch.position.y, z: ch.position.z },
          origRot: ch.rotation.y,
          origScale: { x: ch.scale.x, y: ch.scale.y, z: ch.scale.z },
          origVis: ch.visible,
          deleted: false, box: b, modified: false
        });
        added++;
      }
      if (added > 0) {
        // Retire le parent de la liste de picking pour laisser cliquer ses sous-objets directement
        selected.obj.userData._drilled = true;
        toast(`${added} sous-objets ajoutés !`);
        renderOutliner();
      }
    };
    document.getElementById("lpe-close").onclick = () => select(null);
    document.getElementById("lpe-del").onclick = () => {
      if (!selected) return;
      undoStack.push(snapshot(selected));
      selected.obj.visible = false;
      selected.deleted = true;
      selected.modified = true;
      toast(`Supprimé : ${selected.label}`);
      select(null);
    };
    document.getElementById("lpe-rst").onclick = () => {
      if (!selected) return;
      undoStack.push(snapshot(selected));
      selected.obj.position.set(selected.origPos.x, selected.origPos.y, selected.origPos.z);
      selected.obj.rotation.y = selected.origRot;
      selected.obj.scale.set(selected.origScale.x, selected.origScale.y, selected.origScale.z);
      selected.obj.visible = selected.origVis;
      selected.deleted = false;
      selected.modified = false;
      toast("Objet réinitialisé");
      select(selected);
    };
    document.getElementById("lpe-dup").onclick = () => {
      if (!selected) return;
      const clone = selected.obj.clone(true);
      clone.position.x += 3;
      clone.userData.editorLabel = selected.label + " (copie)";
      (selected.obj.parent || G.scene).add(clone);
      const ne = {
        id: entries.length, obj: clone, label: clone.userData.editorLabel,
        origPos: { x: clone.position.x, y: clone.position.y, z: clone.position.z },
        origRot: clone.rotation.y, origScale: { x: clone.scale.x, y: clone.scale.y, z: clone.scale.z },
        origVis: true, deleted: false, modified: true, isAdded: true, box: getWorldBox(clone)
      };
      entries.push(ne); addedObjects.push(ne);
      toast("Objet dupliqué");
      select(ne);
    };
    document.getElementById("lpe-b-undo").onclick = () => {
      const s = undoStack.pop();
      if (!s) { toast("Rien à annuler"); return; }
      s.entry.obj.position.set(s.pos.x, s.pos.y, s.pos.z);
      s.entry.obj.rotation.y = s.rot;
      s.entry.obj.scale.set(s.scale.x, s.scale.y, s.scale.z);
      s.entry.obj.visible = s.vis;
      s.entry.deleted = s.deleted;
      select(s.entry);
      toast("Action annulée");
    };
    document.getElementById("lpe-b-out").onclick = (e) => {
      const o = document.getElementById("lpe-out");
      o.classList.toggle("on");
      e.currentTarget.classList.toggle("on", o.classList.contains("on"));
    };
    document.getElementById("lpe-b-add-spawn").onclick = () => {
      const m = new Mesh(new BoxGeo(1.4, 0.25, 1.4), new BasicMat({ color: "#4cff7a", transparent: true, opacity: 0.85 }));
      m.position.set(Math.round(camPos.x), 0.15, Math.round(camPos.z - 6));
      m.userData.editorLabel = `Spawn #${customSpawns.length + 1}`;
      G.scene.add(m);
      const ne = { id: entries.length, obj: m, label: m.userData.editorLabel, origPos: { ...m.position }, origRot: 0, origScale: { x: 1, y: 1, z: 1 }, origVis: true, deleted: false, modified: true, isAdded: true, kind: "spawn" };
      entries.push(ne); customSpawns.push(ne); select(ne);
      toast("Spawn ajouté");
    };
    document.getElementById("lpe-b-add-box").onclick = () => {
      const m = new Mesh(new BoxGeo(3, 2.6, 1.2), new BasicMat({ color: "#8a8f80" }));
      m.position.set(Math.round(camPos.x), 1.3, Math.round(camPos.z - 8));
      m.userData.editorLabel = `Bloc / Mur #${addedObjects.length + 1}`;
      G.scene.add(m);
      const ne = { id: entries.length, obj: m, label: m.userData.editorLabel, origPos: { ...m.position }, origRot: 0, origScale: { x: 1, y: 1, z: 1 }, origVis: true, deleted: false, modified: true, isAdded: true, kind: "wall" };
      entries.push(ne); addedObjects.push(ne); select(ne);
      toast("Bloc ajouté");
    };
    document.getElementById("lpe-b-play").onclick = () => {
      location.href = location.pathname;
    };
    document.getElementById("lpe-b-exp").onclick = () => {
      const out = {
        map: "Valsourd-Real-Ch1",
        deleted: entries.filter(e => e.deleted && !e.isAdded).map(e => ({ label: e.label, origPos: e.origPos })),
        modified: entries.filter(e => e.modified && !e.deleted && !e.isAdded).map(e => ({
          label: e.label,
          origPos: e.origPos,
          pos: { x: +e.obj.position.x.toFixed(2), y: +e.obj.position.y.toFixed(2), z: +e.obj.position.z.toFixed(2) },
          rotDeg: Math.round(e.obj.rotation.y * 180 / Math.PI),
          scale: +e.obj.scale.x.toFixed(2)
        })),
        added: entries.filter(e => e.isAdded && !e.deleted).map(e => ({
          kind: e.kind || "clone",
          label: e.label,
          pos: { x: +e.obj.position.x.toFixed(2), y: +e.obj.position.y.toFixed(2), z: +e.obj.position.z.toFixed(2) },
          rotDeg: Math.round(e.obj.rotation.y * 180 / Math.PI),
          scale: +e.obj.scale.x.toFixed(2)
        }))
      };
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
      a.download = "map_edits.json";
      a.click();
      toast("map_edits.json téléchargé !");
    };

    // 7. Caméra Free-Fly fluide (sur la VRAIE caméra du jeu)
    const camPos = { x: 0, y: 22, z: 42 };
    let camYaw = Math.PI, camPitch = -0.45, dragging = false, lx = 0, ly = 0;
    const keys = {};

    document.getElementById("lpe-b-resetcam").onclick = () => {
      camPos.x = 0; camPos.y = 22; camPos.z = 42; camYaw = Math.PI; camPitch = -0.45;
    };

    addEventListener("contextmenu", e => e.preventDefault());
    addEventListener("pointerdown", e => {
      if (e.target.closest("#lpe-root .lpe-glass")) return;
      if (e.button === 2) { dragging = true; lx = e.clientX; ly = e.clientY; return; }
      if (e.button === 0) pickAt(e.clientX, e.clientY);
    });
    addEventListener("pointermove", e => {
      if (!dragging) {
        if (!e.target.closest("#lpe-root .lpe-glass")) {
          const hit = findPick(e.clientX, e.clientY);
          document.body.style.cursor = hit ? "pointer" : "default";
        }
        return;
      }
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      camYaw -= dx * 0.005;
      camPitch = Math.max(-1.48, Math.min(1.48, camPitch - dy * 0.005));
    });
    addEventListener("pointerup", () => dragging = false);
    addEventListener("wheel", e => {
      if (e.target.closest("#lpe-root .lpe-glass")) return;
      const d = -Math.sign(e.deltaY) * 3.5;
      camPos.x += Math.sin(camYaw) * Math.cos(camPitch) * d;
      camPos.y += Math.sin(camPitch) * d;
      camPos.z += Math.cos(camYaw) * Math.cos(camPitch) * d;
    }, { passive: true });
    addEventListener("keydown", e => {
      keys[e.code] = true;
      if (document.activeElement?.tagName === "INPUT") return;
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); document.getElementById("lpe-b-undo").click(); }
      if (e.code === "Delete" || e.code === "Backspace") document.getElementById("lpe-del").click();
      if (e.code === "KeyR" && selected) {
        undoStack.push(snapshot(selected));
        selected.obj.rotation.y += Math.PI / 4;
        selected.modified = true;
        select(selected);
      }
    });
    addEventListener("keyup", e => keys[e.code] = false);

    // 8. Ray/AABB picking sans dépendance externe
    function rayAABB(ox, oy, oz, dx, dy, dz, b) {
      const ix = 1 / (dx || 1e-8), iy = 1 / (dy || 1e-8), iz = 1 / (dz || 1e-8);
      const t1 = (b.minX - ox) * ix, t2 = (b.maxX - ox) * ix;
      const t3 = (b.minY - oy) * iy, t4 = (b.maxY - oy) * iy;
      const t5 = (b.minZ - oz) * iz, t6 = (b.maxZ - oz) * iz;
      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
      if (tmax < 0 || tmin > tmax) return Infinity;
      return tmin >= 0 ? tmin : tmax;
    }

    function findPick(cx, cy) {
      const w = innerWidth, h = innerHeight;
      const ndx = (cx / w) * 2 - 1, ndy = -(cy / h) * 2 + 1;
      const fov = (G.cam.fov || 60) * Math.PI / 180;
      const tanHalf = Math.tan(fov / 2);
      const aspect = w / h;
      let rx = ndx * tanHalf * aspect, ry = ndy * tanHalf, rz = -1;
      const rl = Math.hypot(rx, ry, rz); rx /= rl; ry /= rl; rz /= rl;
      const m = G.cam.matrixWorld.elements;
      const dx = m[0]*rx + m[4]*ry + m[8]*rz;
      const dy = m[1]*rx + m[5]*ry + m[9]*rz;
      const dz = m[2]*rx + m[6]*ry + m[10]*rz;
      let best = null, bestScore = Infinity;
      for (const e of entries) {
        if (e.deleted || !e.obj.visible || e.obj.userData?._drilled || !e.box) continue;
        if (e.box.sx > 38 && e.box.sz > 38) continue; // ignorer le sol/ciel géant
        const t = rayAABB(camPos.x, camPos.y, camPos.z, dx, dy, dz, e.box);
        if (t === Infinity || t < 0.2) continue;
        const vol = Math.max(0.25, e.box.sx * e.box.sy * e.box.sz);
        // Très fort bonus pour les petits objets (poteaux, lampadaires, caisses, portes)
        const score = t * 0.6 + Math.log10(vol) * 5.0;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      return best;
    }

    function pickAt(cx, cy) {
      const best = findPick(cx, cy);
      select(best);
      if (best) toast(`Sélectionné : ${best.label}`);
      else toast("Rien sélectionné ici");
    }

    // 9. Boucle caméra éditeur
    setTimeout(scanScene, 600);
    let lastT = performance.now();
    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      const spd = (keys.ShiftLeft || keys.ShiftRight ? 42 : 18) * dt;
      const fx = Math.sin(camYaw) * Math.cos(camPitch);
      const fy = Math.sin(camPitch);
      const fz = Math.cos(camYaw) * Math.cos(camPitch);
      const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      if (keys.KeyW || keys.ArrowUp)    { camPos.x += fx * spd; camPos.y += fy * spd; camPos.z += fz * spd; }
      if (keys.KeyS || keys.ArrowDown)  { camPos.x -= fx * spd; camPos.y -= fy * spd; camPos.z -= fz * spd; }
      if (keys.KeyD || keys.ArrowRight) { camPos.x -= rx * spd; camPos.z -= rz * spd; }
      if (keys.KeyA || keys.ArrowLeft)  { camPos.x += rx * spd; camPos.z += rz * spd; }
      if (keys.KeyE || keys.Space)      { camPos.y += spd; }
      if (keys.KeyQ || keys.KeyC)       { camPos.y -= spd; }
      G.cam.position.set(camPos.x, camPos.y, camPos.z);
      G.cam.lookAt(camPos.x + fx * 10, camPos.y + fy * 10, camPos.z + fz * 10);
      G.cam.updateMatrixWorld(true);
      if (selected && selGroup.visible) updateSelBox(selected);
      try { G.R?.r?.render(G.scene, G.cam); } catch (_) {}
    }
    requestAnimationFrame(loop);
    toast("Carte réelle Valsourd chargée !");
  }

  if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => setTimeout(boot, 250));
  else setTimeout(boot, 250);
})();
