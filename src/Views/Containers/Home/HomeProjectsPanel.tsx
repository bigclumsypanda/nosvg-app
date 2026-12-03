import { FilePlus2, FolderOpen, Search, Signpost, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { HomeDocument } from "@/Application/Home/Interfaces/HomeDocument";
import type { HomeIndexSnapshot } from "@/Application/Home/Interfaces/HomeIndexSnapshot";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import { Button } from "@/Views/Components/Ui/button";
import { Input } from "@/Views/Components/Ui/input";
import { TooltipProvider } from "@/Views/Components/Ui/tooltip";
import { LegalDocumentDialog } from "@/Views/Containers/App/LegalDocumentDialog";
import type { OpenProjectFileOutcome } from "@/Views/Layouts/Shell/Interfaces/Transition";
import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import { HomeOverviewTiles } from "@/Views/Models/Home/HomeOverviewTiles";
import type { HomeProjectCard } from "@/Views/Models/Home/Types/HomeProjectCard";
import type { HomeSettingsView } from "@/Views/Models/Home/Types/HomeSettingsView";
import type { LegalDocumentKind } from "@/Views/Models/Legal/LegalDocuments";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";
import { useWelcomeTour } from "@/Views/Providers/WelcomeTour/welcome-tour-context";
import { ShortcutActionResolver, ShortcutKey } from "@/Views/Translations";

import { HomeFooter } from "../../Components/Home/HomeFooter";
import { HomeOverview } from "../../Components/Home/HomeOverview";
import { DocumentCard, EmptyState, NewProjectDialog, RemoveProjectDialog } from "../../Components/Home/HomeScreenCards";

const CARD_GRID_CLASS = "grid grid-cols-[repeat(auto-fill,minmax(clamp(13rem,17vw,26rem),1fr))] gap-4 2xl:gap-5";

export interface HomeProjectsPanelProps
{
  readonly service: HomeService;
  readonly onProjectFileOpened?: (outcome: OpenProjectFileOutcome) => void;
  readonly status?: AgentSetupStatus;
  readonly onOpenSettings?: (view: HomeSettingsView) => void;
}

export function HomeProjectsPanel({
  service,
  onProjectFileOpened,
  status,
  onOpenSettings,
}: HomeProjectsPanelProps)
{
  const { t } = useTranslation();
  const tour = useWelcomeTour();
  const { notify } = useNotifications();
  const searchInput = useRef<HTMLInputElement>(null);
  const searchRequest = useRef(0);
  const projectActionInProgress = useRef(false);
  const [snapshot, setSnapshot] = useState<HomeIndexSnapshot>(service.index.snapshot);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<readonly HomeDocument[]>([]);
  const [searching, setSearching] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [legalKind, setLegalKind] = useState<LegalDocumentKind | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<HomeProjectCard | null>(null);

  useEffect(() => {
    const unsubscribe = service.index.subscribe(() => setSnapshot(service.index.snapshot));
    void service.index.reconcile();

    return unsubscribe;
  }, [service]);

  useEffect(() => {
    void service.adoptRecoveredProjects().catch(() => undefined);
  }, [service]);

  const openProjectViaPicker = async (): Promise<void> => {
    if (projectActionInProgress.current) {
      return;
    }

    projectActionInProgress.current = true;
    setOpeningId("picker");

    try {
      const picked = await service.pickAndOpenProjectFile();

      if (picked !== null) {
        onProjectFileOpened?.(picked);
      }
    } catch {
      notify(t("home:projectOpenFailed", { name: "" }), { tone: "error" });
    } finally {
      projectActionInProgress.current = false;
      setOpeningId(null);
    }
  };

  const openProjectViaPickerRef = useRef(openProjectViaPicker);
  openProjectViaPickerRef.current = openProjectViaPicker;

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey)) {
        return;
      }

      const key = ShortcutKey.of(event);

      if (key === "k") {
        event.preventDefault();
        searchInput.current?.focus();

        return;
      }

      if (ShortcutActionResolver.isEditableTarget(event.target)) {
        return;
      }

      if (key === "n") {
        event.preventDefault();
        setNewProjectOpen(true);

        return;
      }

      if (key === "o") {
        event.preventDefault();
        void openProjectViaPickerRef.current();
      }
    };

    window.addEventListener("keydown", onShortcut);

    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    const trimmedQuery = query.trim();
    const request = ++searchRequest.current;

    if (trimmedQuery.length === 0) {
      setResults([]);
      setSearching(false);

      return;
    }

    setResults([]);
    setSearching(true);

    const timer = window.setTimeout(() => {
      void service.index.search(trimmedQuery).then((next) => {
        if (request !== searchRequest.current) {
          return;
        }

        setResults(next);
        setSearching(false);
      });
    }, 160);

    return () => window.clearTimeout(timer);
  }, [query, service]);

  const locateDocument = async (card: HomeProjectCard): Promise<void> => {
    const document = card.document;
    setOpeningId(document.id);

    try {
      const opened = await service.locateDocument(document);

      if (opened !== null) {
        notify(t("home:relinkedDocument", { name: document.fileName }));
      }
    } catch {
      notify(t("home:locateFailed"), { tone: "error" });
    } finally {
      setOpeningId(null);
    }
  };

  const revealDocument = async (card: HomeProjectCard): Promise<void> => {
    const document = card.document;
    setRevealingId(document.id);

    try {
      await service.revealDocument(document);
    } catch {
      notify(t("home:revealFailed", { name: document.fileName }), { tone: "error" });
    } finally {
      setRevealingId(null);
    }
  };

  const removeDocument = async (card: HomeProjectCard): Promise<void> => {
    const document = card.document;

    try {
      await service.removeFromRecents(document.id);
      notify(t("home:removed", { name: document.fileName }));
    } catch {
      notify(t("home:removeFailed", { name: document.fileName }), { tone: "error" });
    }
  };

  const openProjectFile = async (card: HomeProjectCard): Promise<void> => {
    if (projectActionInProgress.current) {
      return;
    }

    const document = card.document;
    projectActionInProgress.current = true;
    setOpeningId(document.id);

    try {
      const outcome = await service.openProjectFile(document.filePath);
      onProjectFileOpened?.(outcome);
    } catch {
      notify(t("home:projectOpenFailed", { name: document.fileName }), { tone: "error" });
    } finally {
      projectActionInProgress.current = false;
      setOpeningId(null);
    }
  };

  const createProject = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const name = newProjectName.trim();

    if (name.length === 0) {
      return;
    }

    if (projectActionInProgress.current) {
      return;
    }

    projectActionInProgress.current = true;
    setOpeningId("new-project");

    try {
      const created = await service.createProjectFile(name);
      onProjectFileOpened?.(created);
      notify(t("home:projectCreated", { name: created.project.name }));
      setNewProjectName("");
      setNewProjectOpen(false);
    } catch {
      notify(t("home:projectCreateFailed"), { tone: "error" });
    } finally {
      projectActionInProgress.current = false;
      setOpeningId(null);
    }
  };

  const hasSearchQuery = query.trim().length > 0;
  const projectCards = useMemo<readonly HomeProjectCard[]>(() => snapshot.recents.map((document) => ({ kind: "document", document })), [snapshot.recents]);
  const unavailableCards = useMemo<readonly HomeProjectCard[]>(() => snapshot.unavailableRecents.map((document) => ({ kind: "document", document })), [snapshot.unavailableRecents]);
  const searchCards = useMemo<readonly HomeProjectCard[]>(() => results.map((document) => ({ kind: "document", document })), [results]);

  const searchEmpty = hasSearchQuery && !searching && searchCards.length === 0;
  const projectBusy = openingId !== null;
  const showSearchProgress = searching;
  const showSearchEmpty = !searching && searchEmpty;

  let searchResultsBody: ReactNode;

  if (showSearchProgress) {
    searchResultsBody = (
      <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
        {t("home:searching")}
      </p>
    );
  } else if (showSearchEmpty) {
    searchResultsBody = (
      <EmptyState
        title={t("home:noResults")}
        detail={t("home:noResultsDetail", { query: query.trim() })}
      />
    );
  } else {
    searchResultsBody = (
      <div className={CARD_GRID_CLASS}>
        {searchCards.map((card) => {
          const cardId = card.document.id;

          return (
            <DocumentCard
              key={cardId}
              busy={projectBusy}
              card={card}
              onLocate={(item) => void locateDocument(item)}
              onOpen={(item) => void openProjectFile(item)}
              onReveal={(item) => void revealDocument(item)}
              onRemove={setPendingRemoval}
              opening={openingId === cardId}
              previewService={service.previews}
              revealing={revealingId === card.document.id}
            />
          );
        })}
      </div>
    );
  }

  const hasProjectCards = projectCards.length > 0;

  let projectCardsBody: ReactNode;

  if (hasProjectCards) {
    projectCardsBody = (
      <div className={CARD_GRID_CLASS}>
        {projectCards.map((card) => {
          const cardId = card.document.id;

          return (
            <DocumentCard
              key={cardId}
              busy={projectBusy}
              card={card}
              onLocate={(item) => void locateDocument(item)}
              onOpen={(item) => void openProjectFile(item)}
              onReveal={(item) => void revealDocument(item)}
              onRemove={setPendingRemoval}
              opening={openingId === cardId}
              previewService={service.previews}
              revealing={revealingId === card.document.id}
            />
          );
        })}
      </div>
    );
  } else {
    projectCardsBody = <EmptyState title={t("home:noProjects")} detail={t("home:noProjectsDetail")} />;
  }

  return (
    <TooltipProvider>
      <section className="flex h-full w-full flex-col overflow-auto" data-testid="home-projects">
        <div className="flex w-full flex-1 flex-col gap-6 px-4 py-5 pb-10 sm:py-6 lg:px-8 2xl:px-12">
          <header className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex flex-row items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <h1 className="sr-only">{t("home:title")}</h1>
                <form
                  className="w-full"
                  role="search"
                  onSubmit={(event) => event.preventDefault()}
                >
                  <label className="sr-only" htmlFor="home-search">
                    {t("home:searchLabel")}
                  </label>
                  <div className="relative">
                    <Search
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      ref={searchInput}
                      id="home-search"
                      className="h-11 bg-background pl-10 pr-12 shadow-xs"
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t("home:searchPlaceholder")}
                      type="search"
                      value={query}
                    />
                    {query.length > 0 && (
                      <Button
                        aria-label={t("home:clearSearch")}
                        className="absolute right-1 top-1/2 -translate-y-1/2"
                        size="icon"
                        type="button"
                        variant="ghost"
                        onClick={() => setQuery("")}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </form>
              </div>

              <div
                aria-label={t("home:actionsLabel")}
                className="flex shrink-0 gap-2"
                data-testid="home-action-group"
                role="group"
              >
                <Button
                  aria-haspopup="dialog"
                  data-testid="home-new-project"
                  disabled={projectBusy}
                  type="button"
                  onClick={() => setNewProjectOpen(true)}
                >
                  <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                  {t("home:newProject")}
                </Button>
                <Button
                  data-testid="home-open-project"
                  disabled={projectBusy}
                  type="button"
                  variant="outline"
                  onClick={() => void openProjectViaPicker()}
                >
                  <FolderOpen aria-hidden="true" data-icon="inline-start" />
                  {t("home:openProject")}
                </Button>
                {tour !== null && (
                  <Button data-testid="home-tour" type="button" variant="ghost" onClick={tour.open}>
                    <Signpost aria-hidden="true" data-icon="inline-start" />
                    {t("home:tour")}
                  </Button>
                )}
              </div>
            </div>
            {!hasSearchQuery && status !== undefined && (
              <HomeOverview
                tiles={HomeOverviewTiles.build(status, { count: projectCards.length }, t)}
                onOpen={(view) => onOpenSettings?.(view)}
              />
            )}
          </header>

          {!snapshot.indexAvailable && (
            <p
              className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground"
              role="status"
            >
              {t("home:indexUnavailable")}
            </p>
          )}

          {hasSearchQuery && (
            <section aria-labelledby="home-documents-heading" className="flex flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <h2 className="text-lg font-semibold" id="home-documents-heading">
                  {t("home:searchResults")}
                </h2>
                {searching && <span className="text-sm text-muted-foreground">{t("home:searching")}</span>}
              </div>

              {searchResultsBody}
            </section>
          )}

          {!hasSearchQuery && (
            <section aria-labelledby="home-projects-heading" className="flex flex-col gap-3">
              <h2 className="sr-only" id="home-projects-heading">
                {t("home:projects")}
              </h2>

              {projectCardsBody}
            </section>
          )}

          {!hasSearchQuery && unavailableCards.length > 0 && (
            <section aria-labelledby="home-unavailable-heading" className="flex flex-col gap-3">
              <div>
                <h2 className="text-lg font-semibold" id="home-unavailable-heading">
                  {t("home:unavailableRecents")}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t("home:unavailableRecentsDetail")}
                </p>
              </div>
              <div className={CARD_GRID_CLASS}>
                {unavailableCards.map((card) => (
                  <DocumentCard
                    key={card.document.id}
                    busy={projectBusy}
                    card={card}
                    onLocate={(item) => void locateDocument(item)}
                    onOpen={(item) => void openProjectFile(item)}
                    onReveal={(item) => void revealDocument(item)}
                    onRemove={setPendingRemoval}
                    opening={openingId === card.document.id}
                    previewService={service.previews}
                    revealing={revealingId === card.document.id}
                  />
                ))}
              </div>
            </section>
          )}
        </div>

        {newProjectOpen && (
          <NewProjectDialog
            name={newProjectName}
            onCancel={() => setNewProjectOpen(false)}
            onNameChange={setNewProjectName}
            onSubmit={(event) => void createProject(event)}
          />
        )}
        {pendingRemoval !== null && (
          <RemoveProjectDialog
            card={pendingRemoval}
            onCancel={() => setPendingRemoval(null)}
            onConfirm={() => {
              const card = pendingRemoval;
              setPendingRemoval(null);
              void removeDocument(card);
            }}
          />
        )}
        <HomeFooter onOpenLicense={() => setLegalKind("license")} />
        {legalKind !== null && (
          <LegalDocumentDialog
            kind={legalKind}
            title={t("app:about.license")}
            onClose={() => setLegalKind(null)}
          />
        )}
      </section>
    </TooltipProvider>
  );
}
