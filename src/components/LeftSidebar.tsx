import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  PlusCircle,
  Search,
  Star,
  Tag,
} from 'lucide-react';
import {
  COMPONENT_CATEGORIES,
  getComponentDefinition,
  searchComponents,
} from '../library/symbols';
import { ComponentCategory } from '../model/types';
import { useEditorStore } from '../store/editorStore';
import { SymbolThumbnail } from './SymbolGraphic';

export const LeftSidebar: React.FC = () => {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<ComponentCategory, boolean>>({
    transistors: false,
    passives: false,
    logic: true,
    amplifiers: false,
    comparators: true,
    building_blocks: false,
    switches: false,
    latches: false,
    dram: false,
    sources: false,
    other: false,
  });

  const mode = useEditorStore((s) => s.mode);
  const placingComponentId = useEditorStore((s) => s.placingComponentId);
  const favoriteIds = useEditorStore((s) => s.favoriteComponentIds);
  const recentIds = useEditorStore((s) => s.recentComponentIds);
  const customSymbols = useEditorStore((s) => s.project.customSymbols);
  const pmosStyle = useEditorStore((s) => s.project.settings.pmosStyle);
  const setPmosStyle = useEditorStore((s) => s.setPmosStyle);
  const startPlaceInstance = useEditorStore((s) => s.startPlaceInstance);
  const startPlaceLabel = useEditorStore((s) => s.startPlaceLabel);
  const toggleFavorite = useEditorStore((s) => s.toggleFavoriteComponent);
  const openCustomSymbolModal = useEditorStore((s) => s.openCustomSymbolModal);

  const filtered = useMemo(() => {
    // Re-run whenever customSymbols changes so newly created/imported symbols show up immediately
    void customSymbols;
    return searchComponents(query);
  }, [query, customSymbols]);

  const favoriteDefs = useMemo(
    () =>
      favoriteIds
        .map((id) => getComponentDefinition(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d)),
    [favoriteIds, customSymbols],
  );

  const recentDefs = useMemo(
    () =>
      recentIds
        .slice(0, 6)
        .map((id) => getComponentDefinition(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d)),
    [recentIds, customSymbols],
  );

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const showNetLabel =
    !query.trim() ||
    'net label'.includes(query.trim().toLowerCase()) ||
    'wire label'.includes(query.trim().toLowerCase()) ||
    'latex'.includes(query.trim().toLowerCase());

  const toggleCat = (cat: ComponentCategory) => {
    setCollapsed((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  return (
    <aside className="left-sidebar" aria-label="Component Library">
      <div className="sidebar-header">
        <span className="sidebar-title">Symbol Library</span>
        <div className="sidebar-header-actions">
          <button
            type="button"
            className="sidebar-icon-btn"
            title="Create or Import Custom Symbol"
            onClick={openCustomSymbolModal}
          >
            <PlusCircle size={13} />
          </button>
          <kbd className="hint-kbd" title="Press I for quick insert">
            I
          </kbd>
        </div>
      </div>

      <div className="library-search-wrap">
        <Search size={13} className="search-icon" />
        <input
          type="text"
          className="library-search-input"
          placeholder="Search NMOS, BLSA, T-Gate, OTA..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search component library"
        />
      </div>

      <div className="library-scroll">
        {/* Favorites Quick Shelf */}
        {!query.trim() && favoriteDefs.length > 0 && (
          <section className="lib-category">
            <div className="lib-cat-header static">
              <Star size={12} className="fav-star-icon active" />
              <span>Favorites</span>
              <span className="lib-cat-count">{favoriteDefs.length}</span>
            </div>
            <div className="lib-grid">
              {favoriteDefs.map((comp) => {
                const isActive = mode === 'place-instance' && placingComponentId === comp.id;
                return (
                  <div key={`fav_${comp.id}`} className="lib-card-wrap">
                    <button
                      className={`lib-card ${isActive ? 'active' : ''}`}
                      title={`${comp.displayName} — Click to place or drag onto canvas`}
                      draggable
                      onClick={() => startPlaceInstance(comp.id)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-analog-component', comp.id);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                    >
                      <div className="lib-thumb">
                        <SymbolThumbnail definition={comp} pmosStyle={pmosStyle} />
                      </div>
                      <span className="lib-card-name">{comp.shortName}</span>
                    </button>
                    <button
                      type="button"
                      className="lib-fav-btn active"
                      title="Remove from Favorites"
                      aria-label={`Unstar ${comp.displayName}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(comp.id);
                      }}
                    >
                      <Star size={10} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recently Used Compact Strip */}
        {!query.trim() && recentDefs.length > 0 && (
          <section className="lib-category">
            <div className="lib-cat-header static">
              <Clock size={12} />
              <span>Recently Used</span>
            </div>
            <div className="lib-recent-row">
              {recentDefs.map((comp) => (
                <button
                  key={`rec_${comp.id}`}
                  type="button"
                  className={`lib-recent-chip ${
                    mode === 'place-instance' && placingComponentId === comp.id ? 'active' : ''
                  }`}
                  title={comp.displayName}
                  onClick={() => startPlaceInstance(comp.id)}
                >
                  {comp.shortName}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Categorized Symbol Catalog */}
        {COMPONENT_CATEGORIES.map((cat) => {
          const items = filtered.filter((c) => c.category === cat.id);
          const includeLabel = cat.id === 'other' && showNetLabel;
          if (items.length === 0 && !includeLabel) return null;
          const isCollapsed = collapsed[cat.id] && !query.trim();

          return (
            <section key={cat.id} className="lib-category">
              <button
                className="lib-cat-header"
                onClick={() => toggleCat(cat.id)}
                aria-expanded={!isCollapsed}
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                <span>{cat.label}</span>
                <span className="lib-cat-count">{items.length + (includeLabel ? 1 : 0)}</span>
              </button>

              {!isCollapsed && (
                <>
                  {cat.id === 'transistors' && (
                    <div className="lib-style-bar" role="group" aria-label="MOSFET symbol style">
                      <button
                        type="button"
                        className={`lib-style-pill ${(pmosStyle ?? 'arrow') === 'arrow' ? 'active' : ''}`}
                        title="Analog textbook style: source arrows on NMOS & PMOS"
                        onClick={() => setPmosStyle('arrow')}
                      >
                        Arrows
                      </button>
                      <button
                        type="button"
                        className={`lib-style-pill ${pmosStyle === 'bubble' ? 'active' : ''}`}
                        title="Digital CMOS style: gate-bubble PMOS & arrowless NMOS"
                        onClick={() => setPmosStyle('bubble')}
                      >
                        ○ / Plain
                      </button>
                    </div>
                  )}
                  <div className="lib-grid">
                  {items.map((comp) => {
                    const isActive =
                      mode === 'place-instance' && placingComponentId === comp.id;
                    const isFav = favSet.has(comp.id);
                    return (
                      <div key={comp.id} className="lib-card-wrap">
                        <button
                          className={`lib-card ${isActive ? 'active' : ''}`}
                          title={`${comp.displayName}${
                            comp.subcircuitTemplateId ? ' (Double-click on canvas or press E to edit internal circuit)' : ''
                          }`}
                          draggable
                          onClick={() => startPlaceInstance(comp.id)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/x-analog-component', comp.id);
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                        >
                          <div className="lib-thumb">
                            <SymbolThumbnail definition={comp} pmosStyle={pmosStyle} />
                          </div>
                          <span className="lib-card-name">{comp.shortName}</span>
                        </button>
                        <button
                          type="button"
                          className={`lib-fav-btn ${isFav ? 'active' : ''}`}
                          title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                          aria-label={`Favorite ${comp.displayName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(comp.id);
                          }}
                        >
                          <Star size={10} />
                        </button>
                      </div>
                    );
                  })}

                  {includeLabel && (
                    <button
                      className={`lib-card ${mode === 'place-label' ? 'active' : ''}`}
                      title="Net Label (L) — Supports LaTeX e.g. V_{DD}, C_{cell}"
                      draggable
                      onClick={() => startPlaceLabel()}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-analog-component', '__net_label__');
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                    >
                      <div className="lib-thumb lib-thumb-label">
                        <Tag size={18} strokeWidth={1.6} />
                      </div>
                      <span className="lib-card-name">LABEL</span>
                    </button>
                  )}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
};
