# Graph Report - flick-app  (2026-11-30)

## Corpus Check
- 316 files · ~458,365 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 7, .example 2, .css 2)

## Summary
- 4986 nodes · 12079 edges · 205 communities (96 shown, 109 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 1337 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ff35d054`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- .create_proposal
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
- django_db
- SecretRedactionFilter
- router.tsx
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
- SessionsListPage.tsx
- MatchConsumer
- ProfilePage.tsx
- manifest.json
- HardConstraintFilter
- UserPreferenceData
- Phase6BatchBBackendTests
- MatchListFilteringSecurityTests
- backend/package.json
- TestIndianLanguageDiscovery
- PreferencesPage.tsx
- AffinityEvaluationTests
- Stage3EndToEndProductValidationTests
- ScreeningSessionResultsAndStatsPersistenceTests
- TmdbChangesService
- SemanticEmbeddingService
- .link_guest_to_user
- SwipeAndMatchingTests
- .record_swipe_response
- compute_preference_alignment
- MovieKeyword
- test_frictionless_onboarding.py
- scripts
- UniversalLocalNetworkDevConfigurationTests
- 2xx — Successful Responses
- React + TypeScript + Vite
- vercel.json
- CatalogueQueueUnitTests
- ProposalAPITestCase
- test_observability_and_security.py
- GuestProvisioningIdempotency
- sw.js
- SoloQuickPickService
- .calculate_allocation
- tsconfig.json
- CatalogueJob
- GuestActivityTrackingTests
- SwipeUndoTests
- MovieSerializer
- TasteEngineService
- set_redis_client
- tests.py
- _get_tmdb_request_headers
- 9. Practical Troubleshooting Playbook
- compute_recovery_lookup_digest
- DeckStateAPITests
- FunctionalAndMobileAuditVerificationTests
- PrivacySafeInviteAttributionTests
- tutorial.ts
- get_tmdb_session
- AdminCommandSecurityTests
- evaluate_eligibility_predicates
- Session
- acquire_tmdb_token
- attribution.py
- ClassicVaultEraFilterTests
- AuthenticationThrottlingTests
- SessionJoiningTests
- _assert_safe_local_database
- GeminiClientAndBackfillTests
- .schedule_taste_sync
- SessionCodeCollisionTests
- canonicalize_recovery_code
- SessionHistoryTests
- ArchiveShelvesService
- DeleteAccountEndpointTests
- EndpointAndAdminHardeningTests
- Swipe
- GuestActivityMiddleware
- calculate_questionnaire_similarity
- WatchlistTests
- SoundSynthesizer
- cosine_similarity
- DynamicMovieCatalogueTests
- UserIdentityLinkModelTests
- views.py
- GuestConversionDataIntegrityTests
- dependencies
- GuestRecoveryAPITests
- update_movie_metadata
- .compile_manifest
- eslint.config.js
- diagnose_lan_connectivity.sh
- SoloQuickPickViewTests
- RecentSessionsTests
- SettingsSecurityTests
- ProposalExecutionWorker
- 6. Flick-Specific Error Handling Architecture
- embeddings.py
- tmdb_rate_limiter.py
- .reconcile
- MockWebSocket
- StreamingFilterAuditTests
- ._query_local_candidates
- devDependencies
- MockWebSocket
- Pre1990ReleasePeriodFilterTests
- .get_recommendations
- SwipeFailureRecoveryAndEdgeCaseTests
- admin.py
- QueueLifecycleAndProvenanceCorrectionTest
- CorrectSyntheticM1RecordsTest
- PasswordResetSecurityTests
- MergeConflictError
- settings.py
- SessionInvitePreviewTests
- _validate_candidate
- SuperLikePersistenceAndAttributionTests
- CuratorsSelectionView
- IntelligenceModelsTestCase
- MotionAndSessionRegressionAuditTests
- InteractionLogProcessingStatusTests
- RedisRateLimiterUnavailableError
- PaginationAndResourceLimitTests
- MovieDetailMetadataTests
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
- TokenAuthMiddleware
- TestCase
- .handle
- DeckStateError
- LimitValidationTest
- parse_retry_after
- vercel.json
- Flick — HTTP Status Codes, Server Logs & Error-Handling Reference
- Command
- verify-batch-b-browser.js
- CandidateRetrievalAndEligibilityTests
- ._start_heartbeat
- seed_genres.py
- seed_providers.py
- MatchReaction
- RecommendationDiscoveryTests
- .test_concurrent_host_and_guest_submissions_resolve_atomically
- calculate_session_statistics
- WorkflowEndToEndIntegrationTests
- .test_concurrent_duplicate_submissions_by_single_user
- .test_concurrent_duplicate_submissions_race_condition
- AuthenticationAndPermissionTests
- MovieManager
- DatabaseConcurrencyAndSwipeReliabilityTests
- MovieTagRelation
- SessionQueryOptimizationTests
- 4. Deciphering Server Logs & Trailing Numbers
- invite.js
- InMemoryTokenBucket
- PostgreSQLQueueConcurrencyTests

## God Nodes (most connected - your core abstractions)
1. `Movie` - 252 edges
2. `Session` - 156 edges
3. `Genre` - 118 edges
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
- `Worker Leases, Fencing Tokens & Heartbeats` --references--> `StaleLeaseOwnershipError`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/catalogue_queue.py
- `HTTP 429 Too Many Requests` --references--> `AuthRateThrottle`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/throttling.py
- `Architecture & Data Decisions` --references--> `InteractionLog`  [INFERRED]
  tasks/plan.md → backend/core/models.py

## Import Cycles
- None detected.

## Communities (205 total, 109 thin omitted)

### Community 0 - ".create_proposal"
Cohesion: 0.06
Nodes (14): ConstraintExpansionProposal, Meta, ConstraintExpansionProposalSerializer, Meta, ProposalError, ProposalExpiredError, ProposalInvalidStateError, ProposalNotFoundError (+6 more)

### Community 2 - "trackEvent"
Cohesion: 0.07
Nodes (70): App(), AnimatedFlickLogo(), AuthRecoveryPrompt(), AuthRecoveryPromptProps, ProvisionContinuationScreen(), ProvisionContinuationScreenProps, identifyUser(), resetAnalyticsIdentity() (+62 more)

### Community 4 - "_make_movie"
Cohesion: 0.13
Nodes (4): DryRunImmutabilityTest, _guard_pass(), _make_movie(), TMDBVerificationPipelineTest

### Community 5 - "DiscoverPage.tsx"
Cohesion: 0.03
Nodes (110): CuratorsDoubleFeature(), FilmCard(), ActionButton(), ActionButtonProps, BoundedOverscroll(), BoundedOverscrollProps, IconTransition(), IconTransitionProps (+102 more)

### Community 6 - "GuestConversionValidationAndRejectionTests"
Cohesion: 0.07
Nodes (3): GuestConversionRecoverySecurityTests, GuestConversionSuccessTests, GuestConversionValidationAndRejectionTests

### Community 8 - "HardConstraints"
Cohesion: 0.08
Nodes (6): ActiveManifestImmutableError, CandidatePool, HardConstraints, ManifestPrioritizationTests, ManifestLearnedFeedbackIntegrationTests, ReproducibilityAndPersistenceTests

### Community 9 - "vitest"
Cohesion: 0.03
Nodes (42): DoubleFeatureResponse, ErrorBoundary, Props, State, mockDoubleFeatureData, SessionPage(), mockCuratorMovie, mockApiRequest (+34 more)

### Community 10 - "SessionPage.tsx"
Cohesion: 0.05
Nodes (68): CuratorsDoubleFeatureProps, FilmCardProps, DeckCardSkeleton(), MatchItemSkeleton(), MovieCardSkeleton(), ShelfSkeleton(), Skeleton(), SkeletonProps (+60 more)

### Community 11 - "django_db"
Cohesion: 0.02
Nodes (55): Command, _build_candidate_queryset(), Command, Command, Migration, Migration, Migration, Migration (+47 more)

### Community 12 - "SecretRedactionFilter"
Cohesion: 0.09
Nodes (4): CorrelationIdFilter, SecretRedactionFilter, SecretRedactionLoggerTests, MovieStreamingOptionsView

### Community 13 - "router.tsx"
Cohesion: 0.12
Nodes (30): AccountSettingsPage, AnimatedRoutes(), AppRouter(), AutoJoin, CreateSessionPage, DiscoverPage, EntryPage, ForgotPasswordPage (+22 more)

### Community 14 - "run_staleness_sweep"
Cohesion: 0.07
Nodes (5): Command, StalenessSweepCheckpoint, Meta, run_staleness_sweep(), StalenessSweepTests

### Community 15 - "HomePage.tsx"
Cohesion: 0.05
Nodes (49): AmbientCardBackdrop(), AmbientCardBackdropProps, AmbientPosterBackdropProps, CinemaAdmissionTicket(), CinemaAdmissionTicketProps, CinemaSalonPass(), CinemaSalonPassProps, ComputedLayout (+41 more)

### Community 16 - ".claim_jobs"
Cohesion: 0.09
Nodes (6): acquire_tmdb_token(), handle_catalogue_classification(), handle_catalogue_enrichment(), record_tmdb_429(), _tmdb_api_get(), Batch2EnrichmentAndWorkerTests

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
Cohesion: 0.09
Nodes (3): transition_movie_classification(), MovieMutationsTestCase, HTTP 403 Forbidden

### Community 22 - "WebSocketRevocationTests"
Cohesion: 0.08
Nodes (8): broadcast_credential_revocation(), WebSocketRevocationTests, run(), run(), run(), run(), run(), run()

### Community 23 - "Batch3WorkerIntegrationTests"
Cohesion: 0.09
Nodes (5): reset_handlers(), handle_full_reconciliation(), handle_sync_changes_feed(), to_json_safe(), Batch3WorkerIntegrationTests

### Community 24 - "apiRequest"
Cohesion: 0.06
Nodes (62): 1. The `ApiError` Class, 2. Automatic Error Message Extraction, 3. Automatic Session Expiration Handling (401 Interceptor), 4. Empty States vs. Actual Errors, Frontend Error Handling (`api.ts` & React), AmbientPosterBackdrop(), AnimatedFlickLogoProps, AuthShell() (+54 more)

### Community 26 - "permissions.py"
Cohesion: 0.15
Nodes (4): configure_sqlite_pragmas(), CoreConfig, CoreConfig, IsOwner

### Community 27 - "CatalogueFuzzySearchTests"
Cohesion: 0.05
Nodes (15): apply_local_catalogue_search(), _build_anchor_queries(), collapse_whitespace(), damerau_levenshtein_distance(), _extract_credit_names(), _fetch_bounded_title_candidates(), _fetch_credit_match_ids(), _has_pg_trgm() (+7 more)

### Community 28 - "tmdb.py"
Cohesion: 0.07
Nodes (22): Command, recalculate_movie_eligibility(), discover_movies(), fetch_cached_tmdb(), format_tmdb_movie(), get_enhanced_movie_details(), get_genres_map(), get_movie_by_tmdb_id() (+14 more)

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+11 more)

### Community 31 - "SessionsListPage.tsx"
Cohesion: 0.12
Nodes (22): formatVerdictLabel(), MatchedMovieLogItem, MatchReactionRow(), MatchReactionRowProps, MatchVerdict, VERDICT_OPTIONS, backdropVariants, backdropVariantsReduced (+14 more)

### Community 33 - "ProfilePage.tsx"
Cohesion: 0.08
Nodes (46): BottomNav(), BottomNavProps, NavTab, CinemaHeader(), CinemaHeaderProps, inferNavTab(), useTheme(), useKeyedActionStatus() (+38 more)

### Community 34 - "manifest.json"
Cohesion: 0.12
Nodes (15): background_color, categories, description, display, icons, lang, name, orientation (+7 more)

### Community 36 - "UserPreferenceData"
Cohesion: 0.04
Nodes (9): normalize_candidate_metadata(), rank_candidates_for_user(), IndividualRelevanceScorer, MovieIntelligenceData, ScoringConfig, ScoringResult, UserPreferenceData, RoomRecommendationScenariosTestCase (+1 more)

### Community 40 - "backend/package.json"
Cohesion: 0.36
Nodes (7): devDependencies, autoprefixer@^10.4.23, postcss@^8.5.6, tailwindcss@^4.1.18, tailwindcss, autoprefixer, postcss

### Community 41 - "TestIndianLanguageDiscovery"
Cohesion: 0.08
Nodes (4): DiscoveryQuerySpec, IndianCatalogueCoverageReport, IndianCatalogueDiscoveryService, TestIndianLanguageDiscovery

### Community 42 - "PreferencesPage.tsx"
Cohesion: 0.12
Nodes (17): EASING, SPRING, OptionIcon(), PreferencesPage(), buildPreferences(), checkSessionState(), handleNext(), handleSkipWithDefaults() (+9 more)

### Community 46 - "TmdbChangesService"
Cohesion: 0.05
Nodes (7): Command, TmdbChangesCheckpoint, Meta, poll_tmdb_changes(), TmdbChangesService, PollTmdbChangesCommandTests, TmdbChangesServiceTests

### Community 47 - "SemanticEmbeddingService"
Cohesion: 0.13
Nodes (6): Command, build_movie_embedding_text(), compute_source_hash(), is_valid_vector(), SemanticEmbeddingService, _hydrate_participant_feedback()

### Community 51 - "compute_preference_alignment"
Cohesion: 0.06
Nodes (10): compute_cohort_divergence(), compute_negative_response_rate(), compute_preference_alignment(), compute_shelf_diversity(), compute_unexposed_discovery_ratio(), _extract_movie_id(), _extract_movie_tokens(), RecommendationEvaluationService (+2 more)

### Community 53 - "test_frictionless_onboarding.py"
Cohesion: 0.06
Nodes (15): is_taste_profile_customized(), reap_abandoned_guests(), merge_guest_activity(), normalize_pair(), AbandonedGuestReaperTests, FrictionlessOnboardingConcurrencyTests, worker(), worker() (+7 more)

### Community 54 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 56 - "2xx — Successful Responses"
Cohesion: 0.13
Nodes (15): 2xx — Successful Responses, 3. Complete HTTP Status Code Guide, 3xx — Redirection & Caching, 5xx — Server-Side & Upstream Errors, HTTP 200 OK, HTTP 201 Created, HTTP 202 Accepted, HTTP 204 No Content (+7 more)

### Community 57 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 61 - "test_observability_and_security.py"
Cohesion: 0.06
Nodes (13): get_correlation_id(), reset_correlation_id(), SecretRedactionFormatter, set_correlation_id(), CorrelationIdMiddleware, CorrelationIdConcurrencyTests, run_all(), worker() (+5 more)

### Community 62 - "GuestProvisioningIdempotency"
Cohesion: 0.06
Nodes (18): AccountAcquisition, GuestProvisioningIdempotency, Meta, create_session_invitation(), generate_opaque_invite_id(), get_or_create_analytics_id(), get_or_create_room_ref(), normalize_channel() (+10 more)

### Community 64 - "SoloQuickPickService"
Cohesion: 0.15
Nodes (3): _contains_cues(), SoloQuickPickFilters, SoloQuickPickService

### Community 65 - ".calculate_allocation"
Cohesion: 0.08
Nodes (3): HamiltonManifestAllocatorTests, NormalManifestCompilationTests, ShortageRedistributionAndFloorTests

### Community 67 - "CatalogueJob"
Cohesion: 0.07
Nodes (15): CatalogueJob, JobType, Meta, Status, CatalogueQueueError, CatalogueQueueService, JobNotFoundError, StaleLeaseOwnershipError (+7 more)

### Community 70 - "MovieSerializer"
Cohesion: 0.10
Nodes (7): MovieExposure, MovieSerializer, Meta, DiscoverView, normalize_pair(), CompleteCatalogueView, RecommendationView

### Community 71 - "TasteEngineService"
Cohesion: 0.05
Nodes (3): _post_merge_hooks(), handle_recompute_taste_profile(), recompute_user_taste_profile()

### Community 72 - "set_redis_client"
Cohesion: 0.10
Nodes (3): set_redis_client(), TMDBRateLimiterProductionFailClosedTests, TMDBRateLimiterRedisLuaMockTests

### Community 73 - "tests.py"
Cohesion: 0.08
Nodes (5): TMDBAPIError, TMDBServiceError, TMDBTimeoutError, Phase6BatchCRecentSessionsAndStreamingTests, StreamingOptionsRemediationTests

### Community 74 - "_get_tmdb_request_headers"
Cohesion: 0.14
Nodes (14): _fetch(), _generate_person_query_variants(), _fetch(), get_movie_watch_providers(), _fetch(), _fetch(), get_tmdb_genres(), _get_tmdb_request_headers() (+6 more)

### Community 79 - "9. Practical Troubleshooting Playbook"
Cohesion: 0.12
Nodes (17): 10. `502 Bad Gateway`, 11. `503 Service Unavailable`, 12. `504 Gateway Timeout`, 13. `ConnectionResetError(54, 'Connection reset by peer')`, 14. `ECONNREFUSED 127.0.0.1:8000`, 15. `AbortError: The operation was aborted`, 16. `CatalogueJob status = failed_permanent`, 1. `200 55` (+9 more)

### Community 80 - "compute_recovery_lookup_digest"
Cohesion: 0.04
Nodes (13): compute_recovery_lookup_digest(), dummy_verify_recovery_code(), generate_recovery_code(), get_recovery_hmac_key(), hash_recovery_code(), verify_recovery_code(), GuestRecoveryConcurrencyTests, RecoveryHandoffReliabilityTests (+5 more)

### Community 84 - "PrivacySafeInviteAttributionTests"
Cohesion: 0.14
Nodes (3): AnalyticsIdentity, compute_k_factor_metrics(), PrivacySafeInviteAttributionTests

### Community 85 - "tutorial.ts"
Cohesion: 0.18
Nodes (21): ANON_ID_STORAGE_KEY, formatTourStorageKey(), generateAnonymousId(), getOrCreateAnonymousBrowserId(), getTourStatus(), getTourStorageKey(), hasSeenTour(), isTourCompletionStatus() (+13 more)

### Community 86 - "get_tmdb_session"
Cohesion: 0.13
Nodes (5): _create_tmdb_session(), get_tmdb_session(), reset_tmdb_session(), Phase6BatchCTMDBReliabilityTests, worker()

### Community 89 - "evaluate_eligibility_predicates"
Cohesion: 0.06
Nodes (7): validate_movie_language(), MovieQuerySet, evaluate_eligibility_predicates(), EligibilityPredicatesOptionBTests, LanguageValidationTests, MovieEligibilityModelAndSignalTests, MovieQuerySetRestrictionTests

### Community 91 - "Session"
Cohesion: 0.06
Nodes (37): CollaborativeAgreement, Genre, Match, Meta, MovieStreamingAvailability, Meta, ProposalOutboxMessage, Meta (+29 more)

### Community 92 - "acquire_tmdb_token"
Cohesion: 0.10
Nodes (4): acquire_tmdb_token(), get_rate_limiter_status(), reset_rate_limiter(), TMDBRateLimiterInMemoryTests

### Community 93 - "attribution.py"
Cohesion: 0.14
Nodes (7): RoomAnalyticsRef, SessionInvitation, Meta, SessionJoinAttribution, attribute_session_join(), compute_is_net_new_user(), record_invitation_opened()

### Community 97 - "_assert_safe_local_database"
Cohesion: 0.22
Nodes (5): _assert_safe_local_database(), _resolve_canonical_db_path(), SafetyGuardDebugFalseTest, SafetyGuardEngineTest, SafetyGuardPathTest

### Community 98 - "GeminiClientAndBackfillTests"
Cohesion: 0.14
Nodes (5): _configured_api_key(), EmbeddingAPIError, EmbeddingConfigurationError, GeminiEmbeddingClient, GeminiClientAndBackfillTests

### Community 101 - ".schedule_taste_sync"
Cohesion: 0.15
Nodes (5): SwipeSerializer, Meta, _run(), SoloQuickPickFeedbackView, _safe_analytics_callback()

### Community 107 - "EndpointAndAdminHardeningTests"
Cohesion: 0.08
Nodes (9): EndpointAndAdminHardeningTests, AuthRateThrottle, GuestProvisionThrottle, GuestRecoverThrottle, GuestRecoveryKeyThrottle, PasswordResetRateThrottle, LoginView, PasswordResetConfirmView (+1 more)

### Community 108 - "Swipe"
Cohesion: 0.03
Nodes (63): GuestProfile, Meta, InteractionLog, Meta, MovieTag, SessionChemistry, Meta, Swipe (+55 more)

### Community 113 - "cosine_similarity"
Cohesion: 0.16
Nodes (5): compute_weighted_centroid(), cosine_similarity(), l2_normalize(), SemanticVectorMathTests, _unit_basis()

### Community 116 - "views.py"
Cohesion: 0.03
Nodes (41): StandardResultsSetPagination, SwipeHistoryPagination, AnalyticsInviteOpenView, AnalyticsKFactorSummaryView, DeckSwipeUndoView, DeleteAccountView, ensure_default_genres(), GenreListView (+33 more)

### Community 118 - "dependencies"
Cohesion: 0.11
Nodes (22): dependencies, canvas-confetti@^1.9.4, framer-motion@^12.31.0, lucide-react@^0.577.0, material-symbols@^0.40.2, posthog-js@^1.319.0, qrcode@^1.5.4, react@^19.2.0 (+14 more)

### Community 119 - "GuestRecoveryAPITests"
Cohesion: 0.06
Nodes (4): ExistingRegisteredUserCompatibilityTests, GuestProvisioningAPITests, GuestRecoveryAPITests, GuestThrottlingTests

### Community 121 - ".compile_manifest"
Cohesion: 0.07
Nodes (3): CollaborativeDeckScorer, ScoredCandidate, BoutiqueManifestCompilationTests

### Community 123 - "eslint.config.js"
Cohesion: 0.15
Nodes (12): eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, typescript-eslint@^8.46.4, eslint, @eslint/js (+4 more)

### Community 128 - "ProposalExecutionWorker"
Cohesion: 0.05
Nodes (7): Command, ProposalExecutionWorker, ProposalService, ProposalLifecycleAndIdempotencyTestCase, ProposalOutboxWorkerTestCase, ProposalServiceTestCase, ProposalOutboxProcessBatchView

### Community 129 - "6. Flick-Specific Error Handling Architecture"
Cohesion: 0.40
Nodes (5): 1. Custom Exception Handler (`backend/backend/exceptions.py`), 2. Secret Redaction Filter (`core/logging.py`), 3. Request Correlation ID Middleware (`core/middleware.py`), 6. Flick-Specific Error Handling Architecture, Backend Error Handling (DRF, Exceptions & Middleware)

### Community 130 - "embeddings.py"
Cohesion: 0.18
Nodes (4): calculate_entropy_bits(), SemanticMoodVector, _invalidate_mood_cache_signal(), register_embedding_signals()

### Community 131 - "tmdb_rate_limiter.py"
Cohesion: 0.16
Nodes (7): calculate_cooldown_with_jitter(), get_redis_client(), is_production(), record_tmdb_429(), _redis_eval_acquire(), _redis_eval_record_429(), _redis_eval_status()

### Community 132 - ".reconcile"
Cohesion: 0.13
Nodes (3): Command, map_swipe_reaction(), reconcile_historical_interactions()

### Community 137 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, jsdom@^30.1.3, tailwindcss@^4.1.18, @testing-library/jest-dom@^7.0.1, @testing-library/react@^16.3.3, @types/canvas-confetti@^1.9.0, @types/node@^24.10.1, @types/react@^19.2.5 (+10 more)

### Community 142 - "admin.py"
Cohesion: 0.20
Nodes (11): CustomUserAdmin, GenreAdmin, MatchAdmin, MovieAdmin, MovieStreamingAvailabilityAdmin, SessionAdmin, SessionStatsAdmin, StreamingProviderAdmin (+3 more)

### Community 144 - "CorrectSyntheticM1RecordsTest"
Cohesion: 0.12
Nodes (5): Command, _inspect_target_records(), _resolve_staff_user(), CorrectSyntheticM1RecordsTest, _guard_pass()

### Community 145 - "PasswordResetSecurityTests"
Cohesion: 0.07
Nodes (3): EmailOrUsernameModelBackend, AuthenticationLoggingSecurityTests, PasswordResetSecurityTests

### Community 146 - "MergeConflictError"
Cohesion: 0.22
Nodes (4): MergeConflictError, MergeInputError, GuestMergeView, GuestRecoverView

### Community 147 - "settings.py"
Cohesion: 0.05
Nodes (8): _ensure_admin_account(), BrevoHTTPBackend, ResendHTTPBackend, scrub_sentry_event(), scrub_value(), SentryScrubberTests, main(), start.sh script

### Community 151 - "CuratorsSelectionView"
Cohesion: 0.18
Nodes (3): CuratorsSelectionView, SoloQuickPickView, YourArchiveView

### Community 155 - "RedisRateLimiterUnavailableError"
Cohesion: 0.29
Nodes (5): RedisRateLimiterUnavailableError, 1. The Movie Database (TMDB), 2. Redis, 3. PostgreSQL & SQLite, External Service Failure Modes (TMDB, Redis, Postgres)

### Community 160 - "batch_sync_prelaunch.py"
Cohesion: 0.27
Nodes (3): Command, _make_session(), _tmdb_get()

### Community 163 - "5. Deep Dive: HTTP 304 Not Modified & Caching"
Cohesion: 0.40
Nodes (5): 5. Deep Dive: HTTP 304 Not Modified & Caching, Conditional Requests (ETag & Last-Modified), How Browser Caching Works, How Caching Is Implemented in Flick, When 304 Is Healthy vs When It Is a Problem

### Community 165 - "vite.config.ts"
Cohesion: 0.22
Nodes (6): @tailwindcss/vite@^4.1.18, vite@^7.2.4, @vitejs/plugin-react@^5.1.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 167 - "4xx — Client-Side Errors"
Cohesion: 0.18
Nodes (11): 4xx — Client-Side Errors, HTTP 400 Bad Request, HTTP 401 Unauthorized, HTTP 404 Not Found, HTTP 405 Method Not Allowed, HTTP 408 Request Timeout, HTTP 409 Conflict, HTTP 413 Content Too Large (+3 more)

### Community 169 - "TokenAuthMiddleware"
Cohesion: 0.29
Nodes (3): get_user_from_token_key(), TokenAuthMiddleware, TokenAuthMiddlewareStack()

### Community 170 - "TestCase"
Cohesion: 0.09
Nodes (4): EmailVerificationTests, GenreIntegrationTests, LocalNetworkConfigurationTests, SessionLifecycleTests

### Community 172 - "DeckStateError"
Cohesion: 0.12
Nodes (9): DeckStateError, InvalidCardIndexError, OutOfOrderResponseError, StaleManifestError, ManifestCompilationError, ReplenishmentInProgressError, TransientReplenishmentError, DeckCardDeliveryView (+1 more)

### Community 178 - "Flick — HTTP Status Codes, Server Logs & Error-Handling Reference"
Cohesion: 0.13
Nodes (14): 10. Glossary of Key Technical Terms, 1. Quick-Reference Cheat Sheet, 2. What Are HTTP Status Codes?, 7. Background Queue & Worker Numbers, 8. Frontend & Build-Related Numbers, At a Glance: What Do These Numbers Mean?, Flick — HTTP Status Codes, Server Logs & Error-Handling Reference, Port Numbers (+6 more)

### Community 180 - "verify-batch-b-browser.js"
Cohesion: 0.21
Nodes (5): puppeteer-core@^25.16.0, SCREENSHOT_DIR, SCREENSHOT_DIR, SCREENSHOT_DIR, puppeteer-core

### Community 181 - "CandidateRetrievalAndEligibilityTests"
Cohesion: 0.04
Nodes (3): fake_ingest(), fake_ingest(), CandidateRetrievalAndEligibilityTests

### Community 189 - "calculate_session_statistics"
Cohesion: 0.22
Nodes (3): calculate_session_statistics(), compute_session_statistics(), serialize_session_matches()

### Community 197 - "MovieTagRelation"
Cohesion: 0.16
Nodes (4): MovieTagRelation, Meta, RegisterSerializer, Meta

### Community 204 - "4. Deciphering Server Logs & Trailing Numbers"
Cohesion: 0.29
Nodes (7): 4. Deciphering Server Logs & Trailing Numbers, Anatomy of a Django/Daphne Access Log, What Do the Trailing Numbers Mean? (The 55 vs 1989 Mystery), Why does `/api/curators-selection/` show `200 1989`?, Why does `/api/users/profile/` show `200 55`?, Why does `GET /api/movies/` show `304 -` or `304 0`?, WSGI vs ASGI Logging Differences

### Community 313 - "PostgreSQLQueueConcurrencyTests"
Cohesion: 0.12
Nodes (3): PostgreSQLQueueConcurrencyTests, do_enqueue(), worker_task()

## Knowledge Gaps
- **109 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Movie` connect `django_db` to `.create_proposal`, `TestIngestionAndProvenance`, `_make_movie`, `HardConstraints`, `SecretRedactionFilter`, `run_staleness_sweep`, `.claim_jobs`, `DoubleFeatureService`, `transition_movie_classification`, `Batch3WorkerIntegrationTests`, `SessionLifecycleAndQuestionnaireRecoveryTests`, `CatalogueFuzzySearchTests`, `tmdb.py`, `HardConstraintFilter`, `UserPreferenceData`, `Phase6BatchBBackendTests`, `._record_interactions`, `MatchListFilteringSecurityTests`, `TestIndianLanguageDiscovery`, `AffinityEvaluationTests`, `Stage3EndToEndProductValidationTests`, `ScreeningSessionResultsAndStatsPersistenceTests`, `TmdbChangesService`, `SemanticEmbeddingService`, `SwipeAndMatchingTests`, `.record_swipe_response`, `compute_preference_alignment`, `MovieKeyword`, `test_frictionless_onboarding.py`, `SoloQuickPickService`, `.calculate_allocation`, `CatalogueJob`, `SwipeUndoTests`, `MovieSerializer`, `tests.py`, `DeckStateAPITests`, `FunctionalAndMobileAuditVerificationTests`, `.resolve_constraints`, `PrivacySafeInviteAttributionTests`, `evaluate_eligibility_predicates`, `Session`, `ClassicVaultEraFilterTests`, `GeminiClientAndBackfillTests`, `.schedule_taste_sync`, `SessionHistoryTests`, `ArchiveShelvesService`, `DeleteAccountEndpointTests`, `Swipe`, `WatchlistTests`, `DynamicMovieCatalogueTests`, `views.py`, `GuestConversionDataIntegrityTests`, `update_movie_metadata`, `.compile_manifest`, `SoloQuickPickViewTests`, `ProposalExecutionWorker`, `embeddings.py`, `StreamingFilterAuditTests`, `._query_local_candidates`, `Pre1990ReleasePeriodFilterTests`, `.get_recommendations`, `SwipeFailureRecoveryAndEdgeCaseTests`, `admin.py`, `QueueLifecycleAndProvenanceCorrectionTest`, `CorrectSyntheticM1RecordsTest`, `_validate_candidate`, `SuperLikePersistenceAndAttributionTests`, `IntelligenceModelsTestCase`, `MotionAndSessionRegressionAuditTests`, `InteractionLogProcessingStatusTests`, `PaginationAndResourceLimitTests`, `MovieDetailMetadataTests`, `TestReliabilityAndRetrieval`, `CoreUserExperienceRepairTests`, `batch_sync_prelaunch.py`, `DiscoverTests`, `SwipeUndoViewInverseParityTests`, `.handle`, `DeckStateError`, `LimitValidationTest`, `CandidateRetrievalAndEligibilityTests`, `RecommendationDiscoveryTests`, `WorkflowEndToEndIntegrationTests`, `AuthenticationAndPermissionTests`, `DatabaseConcurrencyAndSwipeReliabilityTests`, `SessionQueryOptimizationTests`, `PostgreSQLQueueConcurrencyTests`?**
  _High betweenness centrality (0.292) - this node is a cross-community bridge._
- **Are the 152 inferred relationships involving `Movie` (e.g. with `Command` and `Command`) actually correct?**
  _`Movie` has 152 INFERRED edges - model-reasoned connections that need verification._
- **Should `.create_proposal` be split into smaller, more focused modules?**
  _Cohesion score 0.05585106382978723 - nodes in this community are weakly interconnected._
- **Why does `apiRequest()` connect `apiRequest` to `ProfilePage.tsx`, `trackEvent`, `DiscoverPage.tsx`, `vitest`, `SessionPage.tsx`, `PreferencesPage.tsx`, `HomePage.tsx`, `ConstraintExhaustionNoticeModal.tsx`, `SessionsListPage.tsx`?**
  _High betweenness centrality (0.256) - this node is a cross-community bridge._
- **Are the 96 inferred relationships involving `Session` (e.g. with `MatchConsumer` and `SessionDetailSerializer`) actually correct?**
  _`Session` has 96 INFERRED edges - model-reasoned connections that need verification._
- **Should `SessionDetailSerializer` be split into smaller, more focused modules?**
  _Cohesion score 0.10276679841897234 - nodes in this community are weakly interconnected._
- **Why does `6. Flick-Specific Error Handling Architecture` connect `6. Flick-Specific Error Handling Architecture` to `apiRequest`, `Flick — HTTP Status Codes, Server Logs & Error-Handling Reference`, `RedisRateLimiterUnavailableError`?**
  _High betweenness centrality (0.256) - this node is a cross-community bridge._