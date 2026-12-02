# Graph Report - flick-app  (2026-12-02)

## Corpus Check
- 374 files · ~504,843 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 15 file(s) not represented in the graph (top: (none) 10, .example 2, .css 2)

## Summary
- 5330 nodes · 12778 edges · 198 communities (105 shown, 93 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 1367 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2dc327ec`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ref_react
- phase1ActionFeedback.test.tsx
- trackEvent
- django_conf
- test_seed_local_dev_catalogue.py
- EntryPage.tsx
- GuestConversionValidationAndRejectionTests
- WebSocketAuthenticationAndAuthorizationTests
- UserPreferenceData
- vitest
- DiscoverPage.tsx
- SessionPage.tsx
- FunctionalAndMobileAuditVerificationTests
- FrictionlessOnboardingConcurrencyTests
- run_staleness_sweep
- tutorialSystem.test.tsx
- .claim_jobs
- views_invite.py
- DoubleFeatureService
- compilerOptions
- ConstraintExhaustionNoticeModal.tsx
- transition_movie_classification
- WebSocketRevocationTests
- IntelligenceWorkerProcess
- apiRequest
- SessionLifecycleAndQuestionnaireRecoveryTests
- permissions.py
- CatalogueFuzzySearchTests
- tmdb.py
- TmdbChangesService
- compilerOptions
- remotion-studio/package.json
- MatchConsumer
- tutorialSystem.test.tsx
- manifest.json
- CandidateRetrievalAndEligibilityTests
- UserPreferenceData
- DeckStateFunctionalTests
- env
- tmdb_rate_limiter.py
- backend/package.json
- AuthenticationAndPermissionTests
- tmdb_changes.py
- SessionDetailSerializer
- compute_recovery_lookup_digest
- ScreeningSessionResultsAndStatsPersistenceTests
- record-video-1.cjs
- django_db
- GuestProfile
- ProposalAPITestCase
- Pre1990ReleasePeriodFilterTests
- merge_guest_activity
- scripts
- Flick Migration Checklist — Render & Vercel → Coolify + Cloudflare Pages (+ Neon)
- 3. Complete HTTP Status Code Guide
- React + TypeScript + Vite
- vercel.json
- .generate_targeted_discovery_plan
- UserTasteProfile
- Phase6BatchBBackendTests
- ProposalExecutionWorker
- sw.js
- .get_deck
- DeckStateError
- tsconfig.json
- GuestActivityTrackingTests
- TmdbChangesServiceTests
- .get_setup_metadata
- InteractionLog
- tmdb_ingestion.py
- SoloQuickPickRetrievalAndMoodTests
- test_semantic_embeddings.py
- 9. Practical Troubleshooting Playbook
- record-video-2-revised.cjs
- Session
- EndpointAndAdminHardeningTests
- MatchListFilteringSecurityTests
- test_catalogue_eligibility.py
- get_tmdb_session
- TestIndianLanguageDiscovery
- evaluate_eligibility_predicates
- Video2Friends.tsx
- TestCase
- generate-carousel.mjs
- SwipeAndMatchingTests
- CatalogueJob
- AdminCommandSecurityTests
- TmdbChangesCheckpoint
- SemanticEmbeddingService
- settings.py
- MovieQuerySetRestrictionTests
- mail_backends.py
- SwipeUndoTests
- canonicalize_recovery_code
- SessionHistoryTests
- ArchiveShelvesService
- AffinityEvaluationTests
- SessionJoiningTests
- Movie
- SessionCodeCollisionTests
- SettingsSecurityTests
- SoundSynthesizer
- test_observability_and_security.py
- DynamicMovieCatalogueTests
- PwaInstallPrompt.tsx
- views.py
- PrivacySafeInviteAttributionTests
- .compile_manifest
- InteractionLogProcessingStatusTests
- production_settings.py
- Brag Plan: Flick (Vertical Launch Edition)
- .enqueue
- os
- diagnose_lan_connectivity.sh
- SoloQuickPickViewTests
- MovieDetailMetadataTests
- UniversalLocalNetworkDevConfigurationTests
- MovieEligibilityModelAndSignalTests
- EmailVerificationTests
- GuestActivityMiddleware
- WatchlistTests
- The Regional Thriller Hunt — Flick Solo Quick-Pick (15s)
- ref_react
- StreamingFilterAuditTests
- record-clips.cjs
- devDependencies
- Command
- eslint.config.js
- SessionQueryOptimizationTests
- Brag Plan — "The Regional Thriller Hunt" (Flick Solo Quick-Pick)
- admin.py
- Batch5PersonalizationEvaluationTests
- CorrectSyntheticM1RecordsTest
- PasswordResetSecurityTests
- dependencies
- StreamingProvider
- SessionInvitePreviewTests
- 2xx — Successful Responses
- SuperLikePersistenceAndAttributionTests
- MovieSerializer
- IntelligenceModelsTestCase
- MotionAndSessionRegressionAuditTests
- SoloQuickPickService
- 7. Background Queue & Worker Numbers
- MockWebSocket
- MockWebSocket
- CoreUserExperienceRepairTests
- batch_sync_prelaunch.py
- GuestConversionConcurrencyTests
- .test_concurrent_duplicate_submissions_by_single_user
- GuestRecoveryAPITests
- SwipeFailureRecoveryAndEdgeCaseTests
- .test_concurrent_duplicate_submissions_race_condition
- MovieManager
- 4xx — Client-Side Errors
- DeckStateAPITests
- TestReliabilityAndRetrieval
- core/urls.py
- flick-frontend/package.json
- vite.config.ts
- vercel.json
- Flick — HTTP Status Codes, Server Logs & Error-Handling Reference
- Command
- verify-batch-b-browser.js
- TokenAuthMiddleware
- sunday-metrics.mjs
- PaginationAndResourceLimitTests
- AuthenticationThrottlingTests
- DiscoverTests
- HistoricalReconciliationService
- RecentSessionsTests
- 4. Deciphering Server Logs & Trailing Numbers
- invite.js
- MockWebSocket
- IndianCatalogueCoverageReport
- InMemoryTokenBucket
- .record_swipe_response
- enrichment_handlers.py
- Command
- 5. Deep Dive: HTTP 304 Not Modified & Caching
- Hyperframes Composition Brief: Flick (Vertical)
- GuestProvisioningIdempotency
- PostgreSQLQueueConcurrencyTests

## God Nodes (most connected - your core abstractions)
1. `Movie` - 263 edges
2. `Session` - 158 edges
3. `Genre` - 122 edges
4. `Swipe` - 92 edges
5. `apiRequest()` - 91 edges
6. `InteractionLog` - 90 edges
7. `UserPreferenceData` - 80 edges
8. `UserTasteProfile` - 78 edges
9. `HardConstraints` - 71 edges
10. `Match` - 68 edges

## Surprising Connections (you probably didn't know these)
- `2. Secret Redaction Filter (`core/logging.py`)` --references--> `SecretRedactionFilter`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/logging.py
- `Anatomy of a Django/Daphne Access Log` --references--> `CorrelationIdMiddleware`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/middleware.py
- `Worker Leases, Fencing Tokens & Heartbeats` --references--> `StaleLeaseOwnershipError`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/catalogue_queue.py
- `HTTP 403 Forbidden` --references--> `transition_movie_classification()`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/movie_mutations.py
- `HTTP 429 Too Many Requests` --references--> `AuthRateThrottle`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/throttling.py

## Import Cycles
- None detected.

## Communities (198 total, 93 thin omitted)

### Community 0 - "ref_react"
Cohesion: 0.04
Nodes (82): AmbientPosterBackdrop(), BottomNav(), BottomNavProps, NavTab, CinemaHeader(), CinemaHeaderProps, inferNavTab(), ActionButtonProps (+74 more)

### Community 1 - "phase1ActionFeedback.test.tsx"
Cohesion: 0.06
Nodes (33): BoundedOverscroll(), BoundedOverscrollProps, CurtainCallMatchModal(), CurtainCallMatchModalProps, MatchMovie, SalonPassShareModal(), SalonPassShareModalProps, baseMockMovie (+25 more)

### Community 2 - "trackEvent"
Cohesion: 0.07
Nodes (71): App(), AuthRecoveryPrompt(), AuthRecoveryPromptProps, ProvisionContinuationScreen(), ProvisionContinuationScreenProps, identifyUser(), registerAttributionSuperProperties(), resetAnalyticsIdentity() (+63 more)

### Community 3 - "django_conf"
Cohesion: 0.07
Nodes (16): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+8 more)

### Community 4 - "test_seed_local_dev_catalogue.py"
Cohesion: 0.05
Nodes (15): _assert_safe_local_database(), Command, _resolve_canonical_db_path(), _validate_candidate(), CandidatePrevalidationTest, DryRunImmutabilityTest, _guard_pass(), LimitValidationTest (+7 more)

### Community 5 - "EntryPage.tsx"
Cohesion: 0.06
Nodes (44): AnimatedFlickLogo(), AnimatedFlickLogoProps, CinematicLoader(), CinematicLoaderProps, FLICK_LOGOS, getSavedTheme(), getSystemTheme(), Theme (+36 more)

### Community 6 - "GuestConversionValidationAndRejectionTests"
Cohesion: 0.07
Nodes (3): GuestConversionRecoverySecurityTests, GuestConversionSuccessTests, GuestConversionValidationAndRejectionTests

### Community 8 - "UserPreferenceData"
Cohesion: 0.04
Nodes (9): is_catalog_ingestion_enabled(), CandidatePool, HardConstraints, ManifestPrioritizationTests, LocalizedGenreRetrievalTests, fake_ingest(), fake_ingest(), ManifestLearnedFeedbackIntegrationTests (+1 more)

### Community 9 - "vitest"
Cohesion: 0.04
Nodes (42): ErrorBoundary, Props, State, SessionPage(), SessionsListPage(), mockCuratorMovie, mockApiRequest, sampleItems (+34 more)

### Community 10 - "DiscoverPage.tsx"
Cohesion: 0.04
Nodes (60): SharedElement(), formatRuntime(), toHeroBackdropUrl(), bottomSheetVariants, ArchiveShelf, ArchiveShelfSection(), catalogueCardItem, catalogueGridContainer (+52 more)

### Community 11 - "SessionPage.tsx"
Cohesion: 0.08
Nodes (43): DeckCardSkeleton(), MatchItemSkeleton(), MovieCardSkeleton(), ShelfSkeleton(), Skeleton(), SkeletonProps, StreamingItemSkeleton(), Provider (+35 more)

### Community 13 - "FrictionlessOnboardingConcurrencyTests"
Cohesion: 0.15
Nodes (6): FrictionlessOnboardingConcurrencyTests, worker(), worker(), worker(), merge_worker(), thread_b()

### Community 14 - "run_staleness_sweep"
Cohesion: 0.07
Nodes (5): StalenessSweepCheckpoint, Meta, run_staleness_sweep(), StalenessSweepService, StalenessSweepTests

### Community 15 - "tutorialSystem.test.tsx"
Cohesion: 0.08
Nodes (34): AmbientCardBackdrop(), AmbientCardBackdropProps, AmbientPosterBackdropProps, CinemaAdmissionTicket(), CinemaAdmissionTicketProps, CinemaSalonPass(), CinemaSalonPassProps, CuratorsDoubleFeature() (+26 more)

### Community 17 - "views_invite.py"
Cohesion: 0.12
Nodes (3): HealthCheckView, SessionInviteMetadataAPIView, SessionInvitePreviewView

### Community 18 - "DoubleFeatureService"
Cohesion: 0.05
Nodes (5): create_test_movies(), DoubleFeatureAPITests, DoubleFeatureServiceTests, WatchlistBatchAPITests, DoubleFeatureView

### Community 19 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection, moduleResolution (+13 more)

### Community 20 - "ConstraintExhaustionNoticeModal.tsx"
Cohesion: 0.20
Nodes (16): ConstraintExhaustionNoticeModal(), ConstraintExhaustionNoticeModalProps, ConstraintProposalData, DecisionInfo, parseDecision(), CANONICAL_ERAS, CANONICAL_GENRES, CANONICAL_LANGUAGES (+8 more)

### Community 21 - "transition_movie_classification"
Cohesion: 0.06
Nodes (4): transition_movie_classification(), update_movie_metadata(), _validate_field_provenance_updates(), MovieMutationsTestCase

### Community 22 - "WebSocketRevocationTests"
Cohesion: 0.08
Nodes (8): broadcast_credential_revocation(), WebSocketRevocationTests, run(), run(), run(), run(), run(), run()

### Community 23 - "IntelligenceWorkerProcess"
Cohesion: 0.06
Nodes (4): IntelligenceWorkerProcess, _beat(), register_handler(), Batch3WorkerIntegrationTests

### Community 24 - "apiRequest"
Cohesion: 0.06
Nodes (42): 1. The `ApiError` Class, 2. Automatic Error Message Extraction, 3. Automatic Session Expiration Handling (401 Interceptor), 4. Empty States vs. Actual Errors, Frontend Error Handling (`api.ts` & React), formatVerdictLabel(), MatchedMovieLogItem, MatchReactionRow() (+34 more)

### Community 26 - "permissions.py"
Cohesion: 0.15
Nodes (4): configure_sqlite_pragmas(), CoreConfig, CoreConfig, IsOwner

### Community 27 - "CatalogueFuzzySearchTests"
Cohesion: 0.06
Nodes (13): apply_local_catalogue_search(), _build_anchor_queries(), collapse_whitespace(), damerau_levenshtein_distance(), _extract_credit_names(), _fetch_bounded_title_candidates(), _fetch_credit_match_ids(), _has_pg_trgm() (+5 more)

### Community 28 - "tmdb.py"
Cohesion: 0.06
Nodes (36): filter_tmdb_results(), is_explicit_tmdb_item(), discover_movies(), _fetch(), fetch_cached_tmdb(), format_tmdb_movie(), _generate_person_query_variants(), get_enhanced_movie_details() (+28 more)

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+11 more)

### Community 31 - "remotion-studio/package.json"
Cohesion: 0.11
Nodes (22): author, dependencies, playwright@^1.65.1, react@^19.3.1, react-dom@^19.3.1, remotion@^4.0.547, @remotion/bundler@^4.0.547, @remotion/cli@^4.0.547 (+14 more)

### Community 33 - "tutorialSystem.test.tsx"
Cohesion: 0.07
Nodes (43): ComputedLayout, computeTourLayout(), findVisibleTarget(), GestureHintCue(), getClampedTooltipWidth(), getViewportSize(), isFixedOrStickyElement(), isSameLayout() (+35 more)

### Community 34 - "manifest.json"
Cohesion: 0.12
Nodes (15): background_color, categories, description, display, icons, lang, name, orientation (+7 more)

### Community 36 - "UserPreferenceData"
Cohesion: 0.03
Nodes (15): CollaborativeDeckScorer, ScoredCandidate, compute_learned_feedback_from_logs(), FilmNoirClassifier, normalize_candidate_metadata(), rank_candidates_for_user(), WorldCinemaClassifier, IndividualRelevanceScorer (+7 more)

### Community 38 - "env"
Cohesion: 0.07
Nodes (28): run, CATALOG_INGESTION_ENABLED, DATABASE_URL, DEBUG, DJANGO_SECRET_KEY, GEMINI_API_KEY, GUEST_RECOVERY_HMAC_KEY, SECRET_KEY (+20 more)

### Community 39 - "tmdb_rate_limiter.py"
Cohesion: 0.04
Nodes (16): acquire_tmdb_token(), calculate_cooldown_with_jitter(), get_rate_limiter_status(), get_redis_client(), is_production(), parse_retry_after(), record_tmdb_429(), _redis_eval_acquire() (+8 more)

### Community 40 - "backend/package.json"
Cohesion: 0.36
Nodes (7): devDependencies, autoprefixer@^10.4.23, postcss@^8.5.6, tailwindcss@^4.1.18, tailwindcss, autoprefixer, postcss

### Community 42 - "tmdb_changes.py"
Cohesion: 0.17
Nodes (5): Command, PollerLockedError, RateLimitBackoffError, StalePollerOwnershipError, TmdbConfigError

### Community 44 - "compute_recovery_lookup_digest"
Cohesion: 0.05
Nodes (13): calculate_entropy_bits(), compute_recovery_lookup_digest(), dummy_verify_recovery_code(), generate_recovery_code(), get_recovery_hmac_key(), hash_recovery_code(), verify_recovery_code(), generate_opaque_invite_id() (+5 more)

### Community 46 - "record-video-1.cjs"
Cohesion: 0.13
Nodes (16): { chromium }, clickCenter(), createMobileContext(), { execSync }, finalizeVideo(), fs, path, ProductionLogger (+8 more)

### Community 47 - "django_db"
Cohesion: 0.03
Nodes (30): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+22 more)

### Community 49 - "GuestProfile"
Cohesion: 0.04
Nodes (14): GuestProfile, Meta, MovieTag, UserMovieExposure, Meta, UserProfile, TombstoneService, DeckStateConcurrencyTests (+6 more)

### Community 52 - "Pre1990ReleasePeriodFilterTests"
Cohesion: 0.05
Nodes (3): ClassicVaultEraFilterTests, Pre1990ReleasePeriodFilterTests, calculate_preference_score()

### Community 53 - "merge_guest_activity"
Cohesion: 0.07
Nodes (16): SessionChemistry, Meta, UserTasteSignal, Meta, is_taste_profile_customized(), reap_abandoned_guests(), merge_guest_activity(), MergeConflictError (+8 more)

### Community 54 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 55 - "Flick Migration Checklist — Render & Vercel → Coolify + Cloudflare Pages (+ Neon)"
Cohesion: 0.12
Nodes (16): main(), 2.1 Save Every Current Environment Variable from Render & Vercel, 2.2 Take a Full Binary Backup of Render Postgres, 5.1 Create Redis in Coolify, 5.2 Deploy `flick-backend` Web Service, 5.3 Deploy Always-On Background Worker in Coolify, 5.4 Set Up Daily Catalog Ingestion Cron, Architecture After Migration (+8 more)

### Community 56 - "3. Complete HTTP Status Code Guide"
Cohesion: 0.20
Nodes (10): 3. Complete HTTP Status Code Guide, 3xx — Redirection & Caching, 5xx — Server-Side & Upstream Errors, HTTP 301 Moved Permanently, HTTP 302 Found / Temporary Redirect, HTTP 304 Not Modified, HTTP 500 Internal Server Error, HTTP 502 Bad Gateway (+2 more)

### Community 57 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 60 - "UserTasteProfile"
Cohesion: 0.07
Nodes (11): UserTasteProfile, compute_cohort_divergence(), compute_negative_response_rate(), compute_preference_alignment(), compute_shelf_diversity(), compute_unexposed_discovery_ratio(), _extract_movie_id(), _extract_movie_tokens() (+3 more)

### Community 62 - "ProposalExecutionWorker"
Cohesion: 0.03
Nodes (23): Command, ConstraintExpansionProposal, Meta, ProposalOutboxMessage, Meta, ConstraintExpansionProposalSerializer, Meta, ProposalOutboxMessageSerializer (+15 more)

### Community 64 - ".get_deck"
Cohesion: 0.14
Nodes (3): _contains_cues(), SoloQuickPickFilters, CatalogIngestionAndRankingTests

### Community 65 - "DeckStateError"
Cohesion: 0.16
Nodes (7): ConflictingResponseError, DeckStateError, InvalidCardIndexError, OutOfOrderResponseError, StaleManifestError, UndoNotPermittedError, DeckSwipeResponseView

### Community 70 - ".get_setup_metadata"
Cohesion: 0.15
Nodes (3): CuratorsSelectionView, SoloQuickPickView, YourArchiveView

### Community 71 - "InteractionLog"
Cohesion: 0.02
Nodes (45): InteractionLog, Meta, MovieKeyword, UserIdentityLink, LinkType, Meta, compute_weighted_centroid(), _post_merge_hooks() (+37 more)

### Community 72 - "tmdb_ingestion.py"
Cohesion: 0.07
Nodes (11): Command, _ingest_tmdb_results(), build_discovery_slices(), _discover_with_backoff(), DiscoverySlice, handle_catalog_slice_ingestion(), ingest_slice(), run_ingestion_batch() (+3 more)

### Community 74 - "test_semantic_embeddings.py"
Cohesion: 0.05
Nodes (15): Command, SemanticMoodVector, cosine_similarity(), EmbeddingAPIError, EmbeddingConfigurationError, _invalidate_mood_cache_signal(), register_embedding_signals(), _movie_contains() (+7 more)

### Community 79 - "9. Practical Troubleshooting Playbook"
Cohesion: 0.12
Nodes (17): 10. `502 Bad Gateway`, 11. `503 Service Unavailable`, 12. `504 Gateway Timeout`, 13. `ConnectionResetError(54, 'Connection reset by peer')`, 14. `ECONNREFUSED 127.0.0.1:8000`, 15. `AbortError: The operation was aborted`, 16. `CatalogueJob status = failed_permanent`, 1. `200 55` (+9 more)

### Community 80 - "record-video-2-revised.cjs"
Cohesion: 0.13
Nodes (9): { chromium }, createCleanContext(), { execSync }, fs, LOG_DIR, Logger, OUT_DIR, path (+1 more)

### Community 81 - "Session"
Cohesion: 0.04
Nodes (21): CollaborativeAgreement, Session, SessionOccasionState, SessionSerializer, Meta, DeckAdvancementService, ActiveManifestImmutableError, HamiltonManifestAllocator (+13 more)

### Community 82 - "EndpointAndAdminHardeningTests"
Cohesion: 0.07
Nodes (11): EndpointAndAdminHardeningTests, AuthRateThrottle, GuestProvisionThrottle, GuestRecoverThrottle, GuestRecoveryKeyThrottle, PasswordResetRateThrottle, GuestRecoveryKeyView, PasswordResetConfirmView (+3 more)

### Community 86 - "get_tmdb_session"
Cohesion: 0.05
Nodes (12): fetch_tmdb_movies(), _create_tmdb_session(), get_tmdb_session(), reset_tmdb_session(), TMDBAPIError, TMDBServiceError, TMDBTimeoutError, Phase6BatchCRecentSessionsAndStreamingTests (+4 more)

### Community 90 - "Video2Friends.tsx"
Cohesion: 0.09
Nodes (43): AnamorphicFlare(), EASE_OUT, FilmGrainOverlay(), LowerThird(), NetflixScroll15s(), PALETTE, StudioFonts(), UnbrandedPhoneFrame() (+35 more)

### Community 91 - "TestCase"
Cohesion: 0.09
Nodes (4): GenreIntegrationTests, LocalNetworkConfigurationTests, RecommendationDiscoveryTests, SessionLifecycleTests

### Community 92 - "generate-carousel.mjs"
Cohesion: 0.07
Nodes (27): chromeCandidates, { chromium }, loginAsGuest(), playwrightPath, require, runFriendRoomFlow(), STILLS_DIR, VIDEOS_DIR (+19 more)

### Community 94 - "CatalogueJob"
Cohesion: 0.07
Nodes (12): Command, reset_handlers(), CatalogueJob, JobType, Meta, Status, handle_full_reconciliation(), handle_sync_changes_feed() (+4 more)

### Community 97 - "TmdbChangesCheckpoint"
Cohesion: 0.18
Nodes (3): TmdbChangesCheckpoint, Meta, PollTmdbChangesCommandTests

### Community 98 - "SemanticEmbeddingService"
Cohesion: 0.08
Nodes (15): build_movie_embedding_text(), compute_source_hash(), _configured_api_key(), GeminiEmbeddingClient, is_valid_vector(), l2_normalize(), SemanticEmbeddingService, GeminiClientAndBackfillTests (+7 more)

### Community 106 - "AffinityEvaluationTests"
Cohesion: 0.08
Nodes (3): calculate_questionnaire_similarity(), normalize_user_preferences(), AffinityEvaluationTests

### Community 108 - "Movie"
Cohesion: 0.05
Nodes (26): AccountAcquisition, AnalyticsIdentity, Genre, Match, Meta, Movie, MovieStreamingAvailability, Meta (+18 more)

### Community 113 - "test_observability_and_security.py"
Cohesion: 0.04
Nodes (16): CorrelationIdFilter, get_correlation_id(), reset_correlation_id(), SecretRedactionFilter, SecretRedactionFormatter, set_correlation_id(), CorrelationIdMiddleware, CorrelationIdConcurrencyTests (+8 more)

### Community 115 - "PwaInstallPrompt.tsx"
Cohesion: 0.36
Nodes (7): lucide-react@^0.577.0, BeforeInstallPromptEvent, isIosSafari(), isRecentlyDismissed(), isStandalone(), PwaInstallPrompt(), lucide-react

### Community 116 - "views.py"
Cohesion: 0.04
Nodes (20): MatchReaction, Meta, MovieExposure, MovieTagRelation, Meta, StandardResultsSetPagination, SwipeHistoryPagination, RegisterSerializer (+12 more)

### Community 117 - "PrivacySafeInviteAttributionTests"
Cohesion: 0.05
Nodes (16): SessionInvitation, Meta, SessionJoinAttribution, attribute_session_join(), compute_k_factor_metrics(), create_session_invitation(), get_or_create_analytics_id(), normalize_channel() (+8 more)

### Community 118 - ".compile_manifest"
Cohesion: 0.08
Nodes (4): _hydrate_participant_feedback(), BoutiqueManifestCompilationTests, NormalManifestCompilationTests, ShortageRedistributionAndFloorTests

### Community 120 - "production_settings.py"
Cohesion: 0.16
Nodes (3): scrub_sentry_event(), scrub_value(), SentryScrubberTests

### Community 121 - "Brag Plan: Flick (Vertical Launch Edition)"
Cohesion: 0.14
Nodes (13): Audio direction, Brag Plan: Flick (Vertical Launch Edition), Duration: 19s, Format: vertical — 1080x1920 (30fps), Hook (first 2-3 seconds), Key moments (the middle), Outro / punchline, Share copy (draft) (+5 more)

### Community 132 - "The Regional Thriller Hunt — Flick Solo Quick-Pick (15s)"
Cohesion: 0.33
Nodes (5): Adaptation Notes (Real App Verification), Caption, Deliverables, Remotion Project, The Regional Thriller Hunt — Flick Solo Quick-Pick (15s)

### Community 133 - "ref_react"
Cohesion: 0.07
Nodes (55): AccountSettingsPage, AnimatedRoutes(), AppRouter(), AutoJoin, CreateSessionPage, CuratedListPage, DiscoverPage, EntryPage (+47 more)

### Community 136 - "record-clips.cjs"
Cohesion: 0.32
Nodes (12): { chromium }, clickCenter(), CLIPS_DIR, fs, newRecordedContext(), path, provisionGuest(), recordVideo1() (+4 more)

### Community 137 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, tailwindcss@^4.1.18, @testing-library/jest-dom@^7.0.1, @testing-library/react@^16.3.3, @types/canvas-confetti@^1.9.0, @types/react@^19.2.5, @types/react-dom@^19.2.3, typescript@~5.9.3 (+6 more)

### Community 139 - "eslint.config.js"
Cohesion: 0.15
Nodes (12): eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, typescript-eslint@^8.46.4, eslint, @eslint/js (+4 more)

### Community 141 - "Brag Plan — "The Regional Thriller Hunt" (Flick Solo Quick-Pick)"
Cohesion: 0.40
Nodes (4): 1. Inspection Answers (`/brag-slim`), 2. Beat-by-Beat Timeline (15.0s @ 30fps = 450 frames, 1080×1920), 3. Safe Zone & Audio, Brag Plan — "The Regional Thriller Hunt" (Flick Solo Quick-Pick)

### Community 142 - "admin.py"
Cohesion: 0.18
Nodes (13): CustomUserAdmin, GenreAdmin, InteractionLogAdmin, MatchAdmin, MovieAdmin, MovieStreamingAvailabilityAdmin, SessionAdmin, SessionStatsAdmin (+5 more)

### Community 144 - "CorrectSyntheticM1RecordsTest"
Cohesion: 0.11
Nodes (6): Command, _inspect_target_records(), _resolve_staff_user(), _build_candidate_queryset(), CorrectSyntheticM1RecordsTest, _guard_pass()

### Community 145 - "PasswordResetSecurityTests"
Cohesion: 0.08
Nodes (3): EmailOrUsernameModelBackend, AuthenticationLoggingSecurityTests, PasswordResetSecurityTests

### Community 146 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, canvas-confetti@^1.9.4, framer-motion@^12.31.0, material-symbols@^0.40.2, posthog-js@^1.319.0, qrcode@^1.5.4, react@^19.2.0, react-dom@^19.2.0 (+7 more)

### Community 147 - "StreamingProvider"
Cohesion: 0.10
Nodes (7): Command, Command, Command, Command, StreamingProvider, _link_streaming_availability(), resolve_streaming_provider_ids()

### Community 149 - "2xx — Successful Responses"
Cohesion: 0.40
Nodes (5): 2xx — Successful Responses, HTTP 200 OK, HTTP 201 Created, HTTP 202 Accepted, HTTP 204 No Content

### Community 151 - "MovieSerializer"
Cohesion: 0.09
Nodes (7): MovieSerializer, Meta, DiscoverView, MovieCreateView, MovieDetailView, MovieUpdateView, CompleteCatalogueView

### Community 155 - "7. Background Queue & Worker Numbers"
Cohesion: 0.40
Nodes (5): 7. Background Queue & Worker Numbers, Queue Priorities & Fair Scheduling Quotas, Retry Limits, Exponential Backoff & Quarantine, TMDB Dual-Bucket Rate Limiter Constants, Worker Leases, Fencing Tokens & Heartbeats

### Community 160 - "batch_sync_prelaunch.py"
Cohesion: 0.22
Nodes (3): Command, _make_session(), _tmdb_get()

### Community 163 - "GuestRecoveryAPITests"
Cohesion: 0.06
Nodes (4): ExistingRegisteredUserCompatibilityTests, GuestProvisioningAPITests, GuestRecoveryAPITests, GuestThrottlingTests

### Community 167 - "4xx — Client-Side Errors"
Cohesion: 0.17
Nodes (12): 4xx — Client-Side Errors, HTTP 400 Bad Request, HTTP 401 Unauthorized, HTTP 403 Forbidden, HTTP 404 Not Found, HTTP 405 Method Not Allowed, HTTP 408 Request Timeout, HTTP 409 Conflict (+4 more)

### Community 172 - "core/urls.py"
Cohesion: 0.04
Nodes (25): compute_session_statistics(), DeckSwipeUndoView, DeleteAccountView, GenreSyncTMDBView, GuestRecoveryAckView, MatchListView, MovieDeleteView, MovieSyncTMDBView (+17 more)

### Community 174 - "flick-frontend/package.json"
Cohesion: 0.22
Nodes (8): jsdom@^30.1.3, @types/node@^24.10.1, name, private, type, version, jsdom, @types/node

### Community 175 - "vite.config.ts"
Cohesion: 0.22
Nodes (6): @tailwindcss/vite@^4.1.18, vite@^7.2.4, @vitejs/plugin-react@^5.1.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 178 - "Flick — HTTP Status Codes, Server Logs & Error-Handling Reference"
Cohesion: 0.20
Nodes (9): 10. Glossary of Key Technical Terms, 1. Quick-Reference Cheat Sheet, 2. What Are HTTP Status Codes?, 8. Frontend & Build-Related Numbers, At a Glance: What Do These Numbers Mean?, Flick — HTTP Status Codes, Server Logs & Error-Handling Reference, Port Numbers, Table of Contents (+1 more)

### Community 180 - "verify-batch-b-browser.js"
Cohesion: 0.21
Nodes (5): puppeteer-core@^25.16.0, SCREENSHOT_DIR, SCREENSHOT_DIR, SCREENSHOT_DIR, puppeteer-core

### Community 183 - "TokenAuthMiddleware"
Cohesion: 0.29
Nodes (3): get_user_from_token_key(), TokenAuthMiddleware, TokenAuthMiddlewareStack()

### Community 186 - "sunday-metrics.mjs"
Cohesion: 0.40
Nodes (3): days, host, queries

### Community 195 - "HistoricalReconciliationService"
Cohesion: 0.11
Nodes (5): Command, HistoricalReconciliationService, map_swipe_reaction(), reconcile_historical_interactions(), Task 3: Historical Interaction Reconciliation Service & Command

### Community 204 - "4. Deciphering Server Logs & Trailing Numbers"
Cohesion: 0.29
Nodes (7): 4. Deciphering Server Logs & Trailing Numbers, Anatomy of a Django/Daphne Access Log, What Do the Trailing Numbers Mean? (The 55 vs 1989 Mystery), Why does `/api/curators-selection/` show `200 1989`?, Why does `/api/users/profile/` show `200 55`?, Why does `GET /api/movies/` show `304 -` or `304 0`?, WSGI vs ASGI Logging Differences

### Community 211 - "InMemoryTokenBucket"
Cohesion: 0.11
Nodes (10): InMemoryTokenBucket, 1. Custom Exception Handler (`backend/backend/exceptions.py`), 1. The Movie Database (TMDB), 2. Redis, 2. Secret Redaction Filter (`core/logging.py`), 3. PostgreSQL & SQLite, 3. Request Correlation ID Middleware (`core/middleware.py`), 6. Flick-Specific Error Handling Architecture (+2 more)

### Community 213 - ".record_swipe_response"
Cohesion: 0.13
Nodes (3): submit_guest(), submit_host(), SuperLikeReactionMatrixIntegrationTests

### Community 218 - "enrichment_handlers.py"
Cohesion: 0.06
Nodes (15): Command, Command, movie_genres_changed_handler(), recalculate_movie_eligibility(), register_eligibility_signals(), is_explicit_adult_content(), acquire_tmdb_token(), check_deterministic_identity() (+7 more)

### Community 221 - "5. Deep Dive: HTTP 304 Not Modified & Caching"
Cohesion: 0.40
Nodes (5): 5. Deep Dive: HTTP 304 Not Modified & Caching, Conditional Requests (ETag & Last-Modified), How Browser Caching Works, How Caching Is Implemented in Flick, When 304 Is Healthy vs When It Is a Problem

### Community 226 - "Hyperframes Composition Brief: Flick (Vertical)"
Cohesion: 0.33
Nodes (5): Creative Direction, Hyperframes Composition Brief: Flick (Vertical), Objective, Output, Source Material

### Community 229 - "GuestProvisioningIdempotency"
Cohesion: 0.07
Nodes (13): GuestProvisioningIdempotency, Meta, GuestProvisioningIdempotencyTests, generate_session_code(), GuestConvertView, GuestProvisionView, GuestRecoverView, _is_analytics_opted_out() (+5 more)

### Community 313 - "PostgreSQLQueueConcurrencyTests"
Cohesion: 0.12
Nodes (3): PostgreSQLQueueConcurrencyTests, do_enqueue(), worker_task()

## Knowledge Gaps
- **93 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `6. Flick-Specific Error Handling Architecture` connect `InMemoryTokenBucket` to `apiRequest`, `Flick — HTTP Status Codes, Server Logs & Error-Handling Reference`?**
  _High betweenness centrality (0.272) - this node is a cross-community bridge._
- **Are the 157 inferred relationships involving `Movie` (e.g. with `Command` and `Command`) actually correct?**
  _`Movie` has 157 INFERRED edges - model-reasoned connections that need verification._
- **Should `ref_react` be split into smaller, more focused modules?**
  _Cohesion score 0.043838383838383836 - nodes in this community are weakly interconnected._
- **Why does `apiRequest()` connect `apiRequest` to `ref_react`, `trackEvent`, `ref_react`, `EntryPage.tsx`, `vitest`, `DiscoverPage.tsx`, `SessionPage.tsx`, `tutorialSystem.test.tsx`, `ConstraintExhaustionNoticeModal.tsx`?**
  _High betweenness centrality (0.272) - this node is a cross-community bridge._
- **Are the 97 inferred relationships involving `Session` (e.g. with `MatchConsumer` and `SessionDetailSerializer`) actually correct?**
  _`Session` has 97 INFERRED edges - model-reasoned connections that need verification._
- **Should `phase1ActionFeedback.test.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05902980713033314 - nodes in this community are weakly interconnected._
- **Why does `Frontend Error Handling (`api.ts` & React)` connect `apiRequest` to `InMemoryTokenBucket`?**
  _High betweenness centrality (0.271) - this node is a cross-community bridge._