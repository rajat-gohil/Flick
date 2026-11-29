# Graph Report - flick-app  (2026-11-30)

## Corpus Check
- 319 files · ~459,267 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 7, .example 2, .css 2)

## Summary
- 5007 nodes · 12142 edges · 216 communities (94 shown, 122 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 1341 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6e9a740f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ConstraintExpansionProposalSerializer
- SessionDetailSerializer
- trackEvent
- TestIngestionAndProvenance
- _make_movie
- DiscoverPage.tsx
- GuestConversionValidationAndRejectionTests
- WebSocketAuthenticationAndAuthorizationTests
- HardConstraints
- vitest
- SessionPage.tsx
- test_seed_local_dev_catalogue.py
- api.ts
- EntryPage.tsx
- run_staleness_sweep
- HomePage.tsx
- .claim_jobs
- views_invite.py
- DoubleFeatureService
- compilerOptions
- ConstraintExhaustionNoticeModal.tsx
- transition_movie_classification
- WebSocketRevocationTests
- Batch3WorkerIntegrationTests
- apiRequest
- SessionLifecycleAndQuestionnaireRecoveryTests
- permissions.py
- CatalogueFuzzySearchTests
- tmdb.py
- IntelligenceWorkerProcess
- compilerOptions
- motion.ts
- MatchConsumer
- ProfilePage.tsx
- manifest.json
- HardConstraintFilter
- UserPreferenceData
- Phase6BatchBBackendTests
- MatchListFilteringSecurityTests
- backend/package.json
- IndianCatalogueDiscoveryService
- FrictionlessOnboardingConcurrencyTests
- AffinityEvaluationTests
- GuestSecurityHMACAndVerificationTests
- ScreeningSessionResultsAndStatsPersistenceTests
- TmdbChangesService
- embeddings.py
- .link_guest_to_user
- is_explicit_adult_content
- DeckStateFunctionalTests
- compute_preference_alignment
- backfill_embeddings.py
- test_frictionless_onboarding.py
- scripts
- UniversalLocalNetworkDevConfigurationTests
- 2xx — Successful Responses
- React + TypeScript + Vite
- vercel.json
- TestIndianLanguageDiscovery
- ProposalAPITestCase
- test_observability_and_security.py
- UserProfile
- sw.js
- SoloQuickPickService
- retrieval.py
- tsconfig.json
- reap_abandoned_guests
- GuestActivityTrackingTests
- DiscoverView
- TasteEngineService
- set_redis_client
- TMDBAPIError
- 9. Practical Troubleshooting Playbook
- test_guest_api.py
- DeckStateAPITests
- FunctionalAndMobileAuditVerificationTests
- broadcast_credential_revocation
- PrivacySafeInviteAttributionTests
- tutorial.ts
- get_tmdb_session
- AdminCommandSecurityTests
- evaluate_eligibility_predicates
- GuestProvisioningAPITests
- Session
- acquire_tmdb_token
- GuestProfileModelTests
- ClassicVaultEraFilterTests
- AuthenticationThrottlingTests
- SessionJoiningTests
- _assert_safe_local_database
- GeminiClientAndBackfillTests
- ConstraintExpansionProposal
- .schedule_taste_sync
- SessionCodeCollisionTests
- canonicalize_recovery_code
- SessionHistoryTests
- ArchiveShelvesService
- DeleteAccountEndpointTests
- EndpointAndAdminHardeningTests
- models.py
- GuestProfile
- AffinityEvaluationTests
- HistoricalReconciliationServiceTests
- SoundSynthesizer
- cosine_similarity
- DynamicMovieCatalogueTests
- UserIdentityLinkModelTests
- views.py
- RecoveryHandoffReliabilityTests
- dependencies
- GuestRecoveryAPITests
- 0034_guestprofile_models.py
- BoutiqueManifestCompilationTests
- .enqueue
- eslint.config.js
- diagnose_lan_connectivity.sh
- SoloQuickPickViewTests
- RecentSessionsTests
- SettingsSecurityTests
- ProposalExecutionWorker
- 6. Flick-Specific Error Handling Architecture
- Command
- tmdb_rate_limiter.py
- HistoricalReconciliationService
- phase1ActionFeedback.test.tsx
- StreamingFilterAuditTests
- devDependencies
- Command
- Pre1990ReleasePeriodFilterTests
- .get_recommendations
- SwipeFailureRecoveryAndEdgeCaseTests
- admin.py
- handle_recompute_taste_profile
- CorrectSyntheticM1RecordsTest
- PasswordResetSecurityTests
- LocalNetworkConfigurationTests
- settings.py
- SessionInvitePreviewTests
- _validate_candidate
- SuperLikePersistenceAndAttributionTests
- MovieSerializer
- IntelligenceModelsTestCase
- MotionAndSessionRegressionAuditTests
- InteractionLogProcessingStatusTests
- 5xx — Server-Side & Upstream Errors
- PaginationAndResourceLimitTests
- Implementation Plan: Batch 4 — Historical Interaction Reconciliation and Identity Linking
- TestReliabilityAndRetrieval
- CoreUserExperienceRepairTests
- batch_sync_prelaunch.py
- GuestConversionConcurrencyTests
- DiscoverTests
- 5. Deep Dive: HTTP 304 Not Modified & Caching
- calculate_taste_compatibility
- vite.config.ts
- SwipeUndoViewInverseParityTests
- 4xx — Client-Side Errors
- calculate_preference_score
- IndianCatalogueCoverageReport
- TestCase
- .handle
- DeckStateError
- LimitValidationTest
- parse_retry_after
- vercel.json
- Flick — HTTP Status Codes, Server Logs & Error-Handling Reference
- Command
- verify-batch-b-browser.js
- .test_02_gujarati_horror_retrieved_from_tmdb
- Batch 4: Historical Interaction Reconciliation & Identity Linking — Task List
- StreamingProvider
- RecommendationDiscoveryTests
- .record_swipe_response
- .test_concurrent_duplicate_submissions_by_single_user
- .test_concurrent_duplicate_submissions_race_condition
- .test_authenticated_connection_joins_user_group
- AuthenticationAndPermissionTests
- .test_recovery_broadcasts_revocation_event_to_user_group
- DatabaseConcurrencyAndSwipeReliabilityTests
- MovieTagRelation
- .test_disconnect_removes_connection_from_group
- SessionDetailView
- 4. Deciphering Server Logs & Trailing Numbers
- invite.js
- InMemoryTokenBucket
- PostgreSQLQueueConcurrencyTests

## God Nodes (most connected - your core abstractions)
1. `Movie` - 256 edges
2. `Session` - 156 edges
3. `Genre` - 120 edges
4. `apiRequest()` - 91 edges
5. `Swipe` - 90 edges
6. `InteractionLog` - 87 edges
7. `UserPreferenceData` - 80 edges
8. `UserTasteProfile` - 75 edges
9. `HardConstraints` - 71 edges
10. `Match` - 68 edges

## Surprising Connections (you probably didn't know these)
- `2. Secret Redaction Filter (`core/logging.py`)` --references--> `SecretRedactionFilter`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/logging.py
- `Anatomy of a Django/Daphne Access Log` --references--> `CorrelationIdMiddleware`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/middleware.py
- `Architecture & Data Decisions` --references--> `InteractionLog`  [INFERRED]
  tasks/plan.md → backend/core/models.py
- `Worker Leases, Fencing Tokens & Heartbeats` --references--> `StaleLeaseOwnershipError`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/catalogue_queue.py
- `HTTP 403 Forbidden` --references--> `transition_movie_classification()`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/movie_mutations.py

## Import Cycles
- None detected.

## Communities (216 total, 122 thin omitted)

### Community 0 - "ConstraintExpansionProposalSerializer"
Cohesion: 0.17
Nodes (4): ConstraintExpansionProposalSerializer, Meta, ProposalDetailView, ProposalListCreateView

### Community 2 - "trackEvent"
Cohesion: 0.08
Nodes (59): App(), identifyUser(), trackEvent(), clearOpaqueAnalyticsId(), FORBIDDEN_ANALYTICS_KEYS, generateRandomUuid(), getOrCreateOpaqueAnalyticsId(), isAnalyticsOptedOut() (+51 more)

### Community 4 - "_make_movie"
Cohesion: 0.12
Nodes (4): _guard_pass(), _make_movie(), _mock_tmdb_response(), TMDBVerificationPipelineTest

### Community 5 - "DiscoverPage.tsx"
Cohesion: 0.04
Nodes (71): CuratorsDoubleFeatureProps, DoubleFeatureResponse, FilmCard(), FilmCardProps, BoundedOverscroll(), BoundedOverscrollProps, SharedElement(), mockDoubleFeatureData (+63 more)

### Community 6 - "GuestConversionValidationAndRejectionTests"
Cohesion: 0.07
Nodes (3): GuestConversionRecoverySecurityTests, GuestConversionSuccessTests, GuestConversionValidationAndRejectionTests

### Community 8 - "HardConstraints"
Cohesion: 0.02
Nodes (8): CandidatePool, HardConstraints, ManifestPrioritizationTests, LocalizedGenreRetrievalTests, ManifestLearnedFeedbackIntegrationTests, ReproducibilityAndPersistenceTests, PreferenceAndManifestCorrectnessTests, CandidateRetrievalAndEligibilityTests

### Community 9 - "vitest"
Cohesion: 0.04
Nodes (39): ErrorBoundary, Props, State, SessionPage(), SessionsListPage(), mockCuratorMovie, mockApiRequest, mockApiRequest (+31 more)

### Community 10 - "SessionPage.tsx"
Cohesion: 0.08
Nodes (44): DeckCardSkeleton(), MatchItemSkeleton(), MovieCardSkeleton(), ShelfSkeleton(), Skeleton(), SkeletonProps, StreamingItemSkeleton(), Provider (+36 more)

### Community 11 - "test_seed_local_dev_catalogue.py"
Cohesion: 0.06
Nodes (17): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+9 more)

### Community 12 - "api.ts"
Cohesion: 0.09
Nodes (32): AuthRecoveryPrompt(), AuthRecoveryPromptProps, ProvisionContinuationScreen(), ProvisionContinuationScreenProps, acknowledgeRecovery(), buildDeduplicationKey(), clearInFlightRequests(), getBaseUrl (+24 more)

### Community 13 - "EntryPage.tsx"
Cohesion: 0.09
Nodes (25): @testing-library/jest-dom@^7.0.1, AmbientCardBackdropProps, AmbientPosterBackdrop(), AmbientPosterBackdropProps, AnimatedFlickLogo(), AnimatedFlickLogoProps, CinematicLoader(), CinematicLoaderProps (+17 more)

### Community 14 - "run_staleness_sweep"
Cohesion: 0.07
Nodes (5): Command, StalenessSweepCheckpoint, Meta, run_staleness_sweep(), StalenessSweepTests

### Community 15 - "HomePage.tsx"
Cohesion: 0.06
Nodes (46): AmbientCardBackdrop(), CinemaAdmissionTicket(), CinemaAdmissionTicketProps, CinemaSalonPass(), CinemaSalonPassProps, ComputedLayout, computeTourLayout(), findVisibleTarget() (+38 more)

### Community 16 - ".claim_jobs"
Cohesion: 0.06
Nodes (11): Command, recalculate_movie_eligibility(), acquire_tmdb_token(), check_deterministic_identity(), handle_catalogue_classification(), handle_catalogue_enrichment(), is_synthetic_movie(), normalize_title() (+3 more)

### Community 18 - "DoubleFeatureService"
Cohesion: 0.06
Nodes (6): DoubleFeatureService, create_test_movies(), DoubleFeatureAPITests, DoubleFeatureServiceTests, WatchlistBatchAPITests, DoubleFeatureView

### Community 19 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection, moduleResolution (+13 more)

### Community 20 - "ConstraintExhaustionNoticeModal.tsx"
Cohesion: 0.20
Nodes (16): ConstraintExhaustionNoticeModal(), ConstraintExhaustionNoticeModalProps, ConstraintProposalData, DecisionInfo, parseDecision(), CANONICAL_ERAS, CANONICAL_GENRES, CANONICAL_LANGUAGES (+8 more)

### Community 21 - "transition_movie_classification"
Cohesion: 0.07
Nodes (4): transition_movie_classification(), update_movie_metadata(), _validate_field_provenance_updates(), MovieMutationsTestCase

### Community 23 - "Batch3WorkerIntegrationTests"
Cohesion: 0.08
Nodes (9): reset_handlers(), CatalogueJob, JobType, Meta, Status, handle_full_reconciliation(), handle_sync_changes_feed(), to_json_safe() (+1 more)

### Community 24 - "apiRequest"
Cohesion: 0.06
Nodes (68): 1. The `ApiError` Class, 2. Automatic Error Message Extraction, 3. Automatic Session Expiration Handling (401 Interceptor), 4. Empty States vs. Actual Errors, Frontend Error Handling (`api.ts` & React), AccountSettingsPage, AnimatedRoutes(), AppRouter() (+60 more)

### Community 26 - "permissions.py"
Cohesion: 0.15
Nodes (4): configure_sqlite_pragmas(), CoreConfig, CoreConfig, IsOwner

### Community 27 - "CatalogueFuzzySearchTests"
Cohesion: 0.06
Nodes (13): apply_local_catalogue_search(), _build_anchor_queries(), collapse_whitespace(), damerau_levenshtein_distance(), _extract_credit_names(), _fetch_bounded_title_candidates(), _fetch_credit_match_ids(), _has_pg_trgm() (+5 more)

### Community 28 - "tmdb.py"
Cohesion: 0.05
Nodes (40): filter_tmdb_results(), is_explicit_tmdb_item(), discover_movies(), _fetch(), fetch_cached_tmdb(), format_tmdb_movie(), _generate_person_query_variants(), get_enhanced_movie_details() (+32 more)

### Community 29 - "IntelligenceWorkerProcess"
Cohesion: 0.06
Nodes (4): Command, IntelligenceWorkerProcess, _beat(), register_handler()

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+11 more)

### Community 31 - "motion.ts"
Cohesion: 0.04
Nodes (61): formatVerdictLabel(), MatchedMovieLogItem, MatchReactionRow(), MatchReactionRowProps, MatchVerdict, VERDICT_OPTIONS, ActionButtonProps, SharedElementProps (+53 more)

### Community 33 - "ProfilePage.tsx"
Cohesion: 0.08
Nodes (45): BottomNav(), BottomNavProps, NavTab, CinemaHeader(), CinemaHeaderProps, inferNavTab(), IconTransitionProps, useTheme() (+37 more)

### Community 34 - "manifest.json"
Cohesion: 0.12
Nodes (15): background_color, categories, description, display, icons, lang, name, orientation (+7 more)

### Community 36 - "UserPreferenceData"
Cohesion: 0.03
Nodes (16): Movie, movie_genres_changed_handler(), register_eligibility_signals(), CollaborativeDeckScorer, _movie_contains(), _movie_get(), _movie_getitem(), rank_candidates_for_user() (+8 more)

### Community 40 - "backend/package.json"
Cohesion: 0.36
Nodes (7): devDependencies, autoprefixer@^10.4.23, postcss@^8.5.6, tailwindcss@^4.1.18, tailwindcss, autoprefixer, postcss

### Community 42 - "FrictionlessOnboardingConcurrencyTests"
Cohesion: 0.15
Nodes (6): FrictionlessOnboardingConcurrencyTests, worker(), worker(), worker(), merge_worker(), thread_b()

### Community 46 - "TmdbChangesService"
Cohesion: 0.05
Nodes (8): Command, TmdbChangesCheckpoint, Meta, poll_tmdb_changes(), RateLimitBackoffError, TmdbChangesService, PollTmdbChangesCommandTests, TmdbChangesServiceTests

### Community 47 - "embeddings.py"
Cohesion: 0.10
Nodes (11): SemanticMoodVector, build_movie_embedding_text(), compute_source_hash(), compute_weighted_centroid(), _configured_api_key(), _invalidate_mood_cache_signal(), is_valid_vector(), l2_normalize() (+3 more)

### Community 49 - "is_explicit_adult_content"
Cohesion: 0.16
Nodes (3): Command, is_explicit_adult_content(), ContentSafetyFilterTests

### Community 51 - "compute_preference_alignment"
Cohesion: 0.06
Nodes (10): compute_cohort_divergence(), compute_negative_response_rate(), compute_preference_alignment(), compute_shelf_diversity(), compute_unexposed_discovery_ratio(), _extract_movie_id(), _extract_movie_tokens(), RecommendationEvaluationService (+2 more)

### Community 52 - "backfill_embeddings.py"
Cohesion: 0.20
Nodes (3): Command, EmbeddingAPIError, EmbeddingConfigurationError

### Community 53 - "test_frictionless_onboarding.py"
Cohesion: 0.08
Nodes (11): merge_guest_activity(), MergeConflictError, MergeInputError, normalize_pair(), FrictionlessOnboardingBaseTestCase, GuestMergeServiceTests, patched_select_for_update(), GuestProvisioningIdempotencyTests (+3 more)

### Community 54 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 56 - "2xx — Successful Responses"
Cohesion: 0.20
Nodes (10): 2xx — Successful Responses, 3. Complete HTTP Status Code Guide, 3xx — Redirection & Caching, HTTP 200 OK, HTTP 201 Created, HTTP 202 Accepted, HTTP 204 No Content, HTTP 301 Moved Permanently (+2 more)

### Community 57 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 61 - "test_observability_and_security.py"
Cohesion: 0.03
Nodes (20): CorrelationIdFilter, get_correlation_id(), reset_correlation_id(), SecretRedactionFilter, SecretRedactionFormatter, set_correlation_id(), CorrelationIdMiddleware, get_user_from_token_key() (+12 more)

### Community 62 - "UserProfile"
Cohesion: 0.16
Nodes (6): GuestProvisioningIdempotency, Meta, UserProfile, GuestConvertView, GuestProvisionView, _safe_analytics_id()

### Community 64 - "SoloQuickPickService"
Cohesion: 0.13
Nodes (3): _contains_cues(), SoloQuickPickFilters, SoloQuickPickService

### Community 65 - "retrieval.py"
Cohesion: 0.05
Nodes (23): CollaborativeAgreement, SessionOccasionState, calculate_screening_affinity(), calculate_session_statistics(), normalize_user_preferences(), ActiveManifestImmutableError, HamiltonManifestAllocator, InsufficientCandidatesError (+15 more)

### Community 67 - "reap_abandoned_guests"
Cohesion: 0.35
Nodes (3): is_taste_profile_customized(), reap_abandoned_guests(), AbandonedGuestReaperTests

### Community 72 - "set_redis_client"
Cohesion: 0.10
Nodes (3): set_redis_client(), TMDBRateLimiterProductionFailClosedTests, TMDBRateLimiterRedisLuaMockTests

### Community 79 - "9. Practical Troubleshooting Playbook"
Cohesion: 0.12
Nodes (17): 10. `502 Bad Gateway`, 11. `503 Service Unavailable`, 12. `504 Gateway Timeout`, 13. `ConnectionResetError(54, 'Connection reset by peer')`, 14. `ECONNREFUSED 127.0.0.1:8000`, 15. `AbortError: The operation was aborted`, 16. `CatalogueJob status = failed_permanent`, 1. `200 55` (+9 more)

### Community 80 - "test_guest_api.py"
Cohesion: 0.11
Nodes (8): calculate_entropy_bits(), canonicalize_recovery_code(), compute_recovery_lookup_digest(), dummy_verify_recovery_code(), generate_recovery_code(), get_recovery_hmac_key(), hash_recovery_code(), verify_recovery_code()

### Community 83 - "broadcast_credential_revocation"
Cohesion: 0.20
Nodes (3): broadcast_credential_revocation(), run(), run()

### Community 84 - "PrivacySafeInviteAttributionTests"
Cohesion: 0.07
Nodes (13): AccountAcquisition, AnalyticsIdentity, SessionInvitation, Meta, compute_k_factor_metrics(), create_session_invitation(), generate_opaque_invite_id(), get_or_create_analytics_id() (+5 more)

### Community 85 - "tutorial.ts"
Cohesion: 0.18
Nodes (21): ANON_ID_STORAGE_KEY, formatTourStorageKey(), generateAnonymousId(), getOrCreateAnonymousBrowserId(), getTourStatus(), getTourStorageKey(), hasSeenTour(), isTourCompletionStatus() (+13 more)

### Community 86 - "get_tmdb_session"
Cohesion: 0.08
Nodes (6): _create_tmdb_session(), get_tmdb_session(), reset_tmdb_session(), Phase6BatchCRecentSessionsAndStreamingTests, Phase6BatchCTMDBReliabilityTests, worker()

### Community 89 - "evaluate_eligibility_predicates"
Cohesion: 0.06
Nodes (7): validate_movie_language(), MovieQuerySet, evaluate_eligibility_predicates(), EligibilityPredicatesOptionBTests, LanguageValidationTests, MovieEligibilityModelAndSignalTests, MovieQuerySetRestrictionTests

### Community 91 - "Session"
Cohesion: 0.03
Nodes (39): Match, Meta, MovieStreamingAvailability, Meta, RoomAnalyticsRef, Session, SessionChemistry, Meta (+31 more)

### Community 92 - "acquire_tmdb_token"
Cohesion: 0.09
Nodes (3): acquire_tmdb_token(), reset_rate_limiter(), TMDBRateLimiterInMemoryTests

### Community 97 - "_assert_safe_local_database"
Cohesion: 0.13
Nodes (7): _assert_safe_local_database(), _resolve_canonical_db_path(), DryRunImmutabilityTest, QueueLifecycleAndProvenanceCorrectionTest, SafetyGuardDebugFalseTest, SafetyGuardEngineTest, SafetyGuardPathTest

### Community 100 - "ConstraintExpansionProposal"
Cohesion: 0.08
Nodes (8): ConstraintExpansionProposal, Meta, ProposalOutboxMessage, Meta, ProposalOutboxMessageSerializer, Meta, Phase1EndToEndScenarioTestCase, SessionSetPreferencesView

### Community 101 - ".schedule_taste_sync"
Cohesion: 0.15
Nodes (5): SwipeSerializer, Meta, _run(), SoloQuickPickFeedbackView, _safe_analytics_callback()

### Community 107 - "EndpointAndAdminHardeningTests"
Cohesion: 0.09
Nodes (9): EndpointAndAdminHardeningTests, AuthRateThrottle, GuestProvisionThrottle, GuestRecoverThrottle, GuestRecoveryKeyThrottle, PasswordResetRateThrottle, PasswordResetConfirmView, VerifyEmailConfirmView (+1 more)

### Community 108 - "models.py"
Cohesion: 0.02
Nodes (66): Command, Command, Migration, Migration, Migration, Migration, Migration, Migration (+58 more)

### Community 109 - "GuestProfile"
Cohesion: 0.10
Nodes (4): GuestActivityMiddleware, GuestProfile, Meta, GuestRecoveryConcurrencyTests

### Community 116 - "views.py"
Cohesion: 0.02
Nodes (47): MovieExposure, StandardResultsSetPagination, SwipeHistoryPagination, AnalyticsAcquisitionView, AnalyticsInviteOpenView, AnalyticsKFactorSummaryView, compute_session_statistics(), DeleteAccountView (+39 more)

### Community 118 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, canvas-confetti@^1.9.4, framer-motion@^12.31.0, lucide-react@^0.577.0, material-symbols@^0.40.2, posthog-js@^1.319.0, qrcode@^1.5.4, react@^19.2.0 (+8 more)

### Community 119 - "GuestRecoveryAPITests"
Cohesion: 0.08
Nodes (3): ExistingRegisteredUserCompatibilityTests, GuestRecoveryAPITests, GuestThrottlingTests

### Community 120 - "0034_guestprofile_models.py"
Cohesion: 0.29
Nodes (3): Migration, Migration, Migration

### Community 123 - "eslint.config.js"
Cohesion: 0.15
Nodes (12): eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, typescript-eslint@^8.46.4, eslint, @eslint/js (+4 more)

### Community 128 - "ProposalExecutionWorker"
Cohesion: 0.04
Nodes (14): Command, ProposalExecutionWorker, ProposalError, ProposalExpiredError, ProposalInvalidStateError, ProposalNotFoundError, ProposalPermissionDeniedError, ProposalService (+6 more)

### Community 129 - "6. Flick-Specific Error Handling Architecture"
Cohesion: 0.40
Nodes (5): 1. Custom Exception Handler (`backend/backend/exceptions.py`), 2. Secret Redaction Filter (`core/logging.py`), 3. Request Correlation ID Middleware (`core/middleware.py`), 6. Flick-Specific Error Handling Architecture, Backend Error Handling (DRF, Exceptions & Middleware)

### Community 131 - "tmdb_rate_limiter.py"
Cohesion: 0.15
Nodes (9): calculate_cooldown_with_jitter(), get_rate_limiter_status(), get_redis_client(), is_production(), record_tmdb_429(), _redis_eval_acquire(), _redis_eval_record_429(), _redis_eval_status() (+1 more)

### Community 132 - "HistoricalReconciliationService"
Cohesion: 0.19
Nodes (6): HistoricalReconciliationService, map_swipe_reaction(), reconcile_historical_interactions(), Task 3: Historical Interaction Reconciliation Service & Command, Checkpoint 2: Reconciliation & Identity Complete, Phase 2: Reconciliation & Identity

### Community 133 - "phase1ActionFeedback.test.tsx"
Cohesion: 0.06
Nodes (31): CuratorsDoubleFeature(), ActionButton(), IconTransition(), MOTION_PROPS, RecoveryCodeModal(), RecoveryCodeModalProps, CurtainCallMatchModal(), CurtainCallMatchModalProps (+23 more)

### Community 137 - "devDependencies"
Cohesion: 0.12
Nodes (21): devDependencies, jsdom@^30.1.3, tailwindcss@^4.1.18, @testing-library/react@^16.3.3, @types/canvas-confetti@^1.9.0, @types/node@^24.10.1, @types/react@^19.2.5, @types/react-dom@^19.2.3 (+13 more)

### Community 142 - "admin.py"
Cohesion: 0.20
Nodes (11): CustomUserAdmin, GenreAdmin, MatchAdmin, MovieAdmin, MovieStreamingAvailabilityAdmin, SessionAdmin, SessionStatsAdmin, StreamingProviderAdmin (+3 more)

### Community 144 - "CorrectSyntheticM1RecordsTest"
Cohesion: 0.12
Nodes (5): Command, _inspect_target_records(), _resolve_staff_user(), CorrectSyntheticM1RecordsTest, _guard_pass()

### Community 145 - "PasswordResetSecurityTests"
Cohesion: 0.07
Nodes (4): EmailOrUsernameModelBackend, AuthenticationLoggingSecurityTests, PasswordResetSecurityTests, LoginView

### Community 147 - "settings.py"
Cohesion: 0.05
Nodes (8): _ensure_admin_account(), BrevoHTTPBackend, ResendHTTPBackend, scrub_sentry_event(), scrub_value(), SentryScrubberTests, main(), start.sh script

### Community 151 - "MovieSerializer"
Cohesion: 0.08
Nodes (7): MovieSerializer, Meta, MovieDetailMetadataTests, CompleteCatalogueView, CuratorsSelectionView, SoloQuickPickView, YourArchiveView

### Community 155 - "5xx — Server-Side & Upstream Errors"
Cohesion: 0.40
Nodes (5): 5xx — Server-Side & Upstream Errors, HTTP 500 Internal Server Error, HTTP 502 Bad Gateway, HTTP 503 Service Unavailable, HTTP 504 Gateway Timeout

### Community 157 - "Implementation Plan: Batch 4 — Historical Interaction Reconciliation and Identity Linking"
Cohesion: 0.40
Nodes (4): Architecture & Data Decisions, Implementation Plan: Batch 4 — Historical Interaction Reconciliation and Identity Linking, Risks and Mitigations, Work Breakdown & Dependencies

### Community 160 - "batch_sync_prelaunch.py"
Cohesion: 0.18
Nodes (4): Command, _make_session(), _tmdb_get(), fetch_tmdb_movies()

### Community 163 - "5. Deep Dive: HTTP 304 Not Modified & Caching"
Cohesion: 0.40
Nodes (5): 5. Deep Dive: HTTP 304 Not Modified & Caching, Conditional Requests (ETag & Last-Modified), How Browser Caching Works, How Caching Is Implemented in Flick, When 304 Is Healthy vs When It Is a Problem

### Community 165 - "vite.config.ts"
Cohesion: 0.22
Nodes (6): @tailwindcss/vite@^4.1.18, vite@^7.2.4, @vitejs/plugin-react@^5.1.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 167 - "4xx — Client-Side Errors"
Cohesion: 0.18
Nodes (11): 4xx — Client-Side Errors, HTTP 400 Bad Request, HTTP 401 Unauthorized, HTTP 403 Forbidden, HTTP 404 Not Found, HTTP 405 Method Not Allowed, HTTP 408 Request Timeout, HTTP 409 Conflict (+3 more)

### Community 170 - "TestCase"
Cohesion: 0.09
Nodes (4): EmailVerificationTests, GenreIntegrationTests, SessionLifecycleTests, WatchlistTests

### Community 172 - "DeckStateError"
Cohesion: 0.11
Nodes (9): ConflictingResponseError, DeckStateError, InvalidCardIndexError, OutOfOrderResponseError, StaleManifestError, UndoNotPermittedError, DeckCardDeliveryView, DeckSwipeResponseView (+1 more)

### Community 178 - "Flick — HTTP Status Codes, Server Logs & Error-Handling Reference"
Cohesion: 0.13
Nodes (14): 10. Glossary of Key Technical Terms, 1. Quick-Reference Cheat Sheet, 2. What Are HTTP Status Codes?, 7. Background Queue & Worker Numbers, 8. Frontend & Build-Related Numbers, At a Glance: What Do These Numbers Mean?, Flick — HTTP Status Codes, Server Logs & Error-Handling Reference, Port Numbers (+6 more)

### Community 180 - "verify-batch-b-browser.js"
Cohesion: 0.21
Nodes (5): puppeteer-core@^25.16.0, SCREENSHOT_DIR, SCREENSHOT_DIR, SCREENSHOT_DIR, puppeteer-core

### Community 182 - "Batch 4: Historical Interaction Reconciliation & Identity Linking — Task List"
Cohesion: 0.50
Nodes (3): Batch 4: Historical Interaction Reconciliation & Identity Linking — Task List, Checkpoint 3: Batch 4 Complete, Phase 3: Durable Taste Engine & Tombstone Anonymization

### Community 184 - "StreamingProvider"
Cohesion: 0.18
Nodes (5): Command, Command, StreamingProvider, _link_streaming_availability(), resolve_streaming_provider_ids()

### Community 188 - ".record_swipe_response"
Cohesion: 0.16
Nodes (3): submit_guest(), submit_host(), SuperLikeReactionMatrixIntegrationTests

### Community 197 - "MovieTagRelation"
Cohesion: 0.15
Nodes (6): MatchReaction, Meta, MovieTagRelation, Meta, RegisterSerializer, Meta

### Community 204 - "4. Deciphering Server Logs & Trailing Numbers"
Cohesion: 0.29
Nodes (7): 4. Deciphering Server Logs & Trailing Numbers, Anatomy of a Django/Daphne Access Log, What Do the Trailing Numbers Mean? (The 55 vs 1989 Mystery), Why does `/api/curators-selection/` show `200 1989`?, Why does `/api/users/profile/` show `200 55`?, Why does `GET /api/movies/` show `304 -` or `304 0`?, WSGI vs ASGI Logging Differences

### Community 211 - "InMemoryTokenBucket"
Cohesion: 0.15
Nodes (5): InMemoryTokenBucket, 1. The Movie Database (TMDB), 2. Redis, 3. PostgreSQL & SQLite, External Service Failure Modes (TMDB, Redis, Postgres)

### Community 313 - "PostgreSQLQueueConcurrencyTests"
Cohesion: 0.09
Nodes (6): CatalogueQueueError, JobNotFoundError, StaleLeaseOwnershipError, PostgreSQLQueueConcurrencyTests, do_enqueue(), worker_task()

## Knowledge Gaps
- **122 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Movie` connect `UserPreferenceData` to `TestIngestionAndProvenance`, `_make_movie`, `HardConstraints`, `test_seed_local_dev_catalogue.py`, `run_staleness_sweep`, `.claim_jobs`, `DoubleFeatureService`, `transition_movie_classification`, `Batch3WorkerIntegrationTests`, `SessionLifecycleAndQuestionnaireRecoveryTests`, `CatalogueFuzzySearchTests`, `tmdb.py`, `HardConstraintFilter`, `Phase6BatchBBackendTests`, `._record_interactions`, `MatchListFilteringSecurityTests`, `IndianCatalogueDiscoveryService`, `FrictionlessOnboardingConcurrencyTests`, `ScreeningSessionResultsAndStatsPersistenceTests`, `TmdbChangesService`, `embeddings.py`, `is_explicit_adult_content`, `DeckStateFunctionalTests`, `compute_preference_alignment`, `backfill_embeddings.py`, `test_frictionless_onboarding.py`, `TestIndianLanguageDiscovery`, `SoloQuickPickService`, `retrieval.py`, `DiscoverView`, `TMDBAPIError`, `DeckStateAPITests`, `FunctionalAndMobileAuditVerificationTests`, `PrivacySafeInviteAttributionTests`, `get_tmdb_session`, `evaluate_eligibility_predicates`, `Session`, `ClassicVaultEraFilterTests`, `_assert_safe_local_database`, `GeminiClientAndBackfillTests`, `ConstraintExpansionProposal`, `.schedule_taste_sync`, `SessionHistoryTests`, `ArchiveShelvesService`, `DeleteAccountEndpointTests`, `models.py`, `AffinityEvaluationTests`, `HistoricalReconciliationServiceTests`, `DynamicMovieCatalogueTests`, `views.py`, `BoutiqueManifestCompilationTests`, `SoloQuickPickViewTests`, `ProposalExecutionWorker`, `StreamingFilterAuditTests`, `.classify_pool`, `Command`, `Pre1990ReleasePeriodFilterTests`, `.get_recommendations`, `SwipeFailureRecoveryAndEdgeCaseTests`, `admin.py`, `CorrectSyntheticM1RecordsTest`, `_validate_candidate`, `SuperLikePersistenceAndAttributionTests`, `MovieSerializer`, `IntelligenceModelsTestCase`, `MotionAndSessionRegressionAuditTests`, `InteractionLogProcessingStatusTests`, `PaginationAndResourceLimitTests`, `TestReliabilityAndRetrieval`, `CoreUserExperienceRepairTests`, `batch_sync_prelaunch.py`, `DiscoverTests`, `SwipeUndoViewInverseParityTests`, `TestCase`, `.handle`, `DeckStateError`, `LimitValidationTest`, `StreamingProvider`, `RecommendationDiscoveryTests`, `.record_swipe_response`, `AuthenticationAndPermissionTests`, `DatabaseConcurrencyAndSwipeReliabilityTests`, `PostgreSQLQueueConcurrencyTests`?**
  _High betweenness centrality (0.263) - this node is a cross-community bridge._
- **Are the 154 inferred relationships involving `Movie` (e.g. with `Command` and `Command`) actually correct?**
  _`Movie` has 154 INFERRED edges - model-reasoned connections that need verification._
- **Should `SessionDetailSerializer` be split into smaller, more focused modules?**
  _Cohesion score 0.10822510822510822 - nodes in this community are weakly interconnected._
- **Why does `6. Flick-Specific Error Handling Architecture` connect `6. Flick-Specific Error Handling Architecture` to `apiRequest`, `Flick — HTTP Status Codes, Server Logs & Error-Handling Reference`, `InMemoryTokenBucket`?**
  _High betweenness centrality (0.251) - this node is a cross-community bridge._
- **Are the 96 inferred relationships involving `Session` (e.g. with `MatchConsumer` and `SessionDetailSerializer`) actually correct?**
  _`Session` has 96 INFERRED edges - model-reasoned connections that need verification._
- **Should `trackEvent` be split into smaller, more focused modules?**
  _Cohesion score 0.08296751536435469 - nodes in this community are weakly interconnected._
- **Why does `apiRequest()` connect `apiRequest` to `ProfilePage.tsx`, `trackEvent`, `DiscoverPage.tsx`, `phase1ActionFeedback.test.tsx`, `vitest`, `SessionPage.tsx`, `api.ts`, `HomePage.tsx`, `ConstraintExhaustionNoticeModal.tsx`, `motion.ts`?**
  _High betweenness centrality (0.244) - this node is a cross-community bridge._