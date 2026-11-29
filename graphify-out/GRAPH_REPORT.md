# Graph Report - flick-app  (2026-11-30)

## Corpus Check
- 319 files · ~459,880 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 7, .example 2, .css 2)

## Summary
- 5008 nodes · 12149 edges · 218 communities (85 shown, 133 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 1341 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4a39bfce`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- .enqueue
- SessionDetailSerializer
- trackEvent
- TestIngestionAndProvenance
- _make_movie
- SecretRedactionLoggerTests
- GuestConversionValidationAndRejectionTests
- WebSocketAuthenticationAndAuthorizationTests
- Session
- vitest
- SessionPage.tsx
- attribution.py
- get_correlation_id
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
- motion.ts
- MatchConsumer
- ProfilePage.tsx
- manifest.json
- HardConstraintFilter
- Stage3EndToEndProductValidationTests
- Phase6BatchBBackendTests
- IndividualRelevanceScorer
- PreferenceAndManifestCorrectnessTests
- backend/package.json
- .generate_targeted_discovery_plan
- .create_guest
- AffinityEvaluationTests
- GuestSecurityHMACAndVerificationTests
- ScreeningSessionResultsAndStatsPersistenceTests
- TmdbChangesService
- TasteEngineService
- .link_guest_to_user
- test_observability_and_security.py
- DeckStateFunctionalTests
- InteractionLog
- SoloQuickPickRetrievalAndMoodTests
- Swipe
- scripts
- UniversalLocalNetworkDevConfigurationTests
- 2xx — Successful Responses
- React + TypeScript + Vite
- vercel.json
- TestIndianLanguageDiscovery
- ProposalAPITestCase
- CorrelationIdMiddleware
- generate_recovery_code
- sw.js
- .get_deck
- HamiltonManifestAllocatorTests
- tsconfig.json
- batch3_handlers.py
- GuestActivityTrackingTests
- DiscoverView
- set_redis_client
- TMDBTimeoutError
- 9. Practical Troubleshooting Playbook
- test_guest_api.py
- DeckStateAPITests
- FunctionalAndMobileAuditVerificationTests
- SoloQuickPickService
- PrivacySafeInviteAttributionTests
- tutorial.ts
- get_tmdb_session
- settings.py
- evaluate_eligibility_predicates
- GuestProvisioningAPITests
- Match
- acquire_tmdb_token
- GuestProfileModelTests
- ClassicVaultEraFilterTests
- AuthenticationThrottlingTests
- rank_candidates_for_user
- _assert_safe_local_database
- SemanticEmbeddingService
- DeckAdvancementService
- GuestRecoveryAPITests
- SwipeSerializer
- os
- canonicalize_recovery_code
- SessionHistoryTests
- ArchiveShelvesService
- Any
- django_db
- GuestRecoveryConcurrencyTests
- .schedule_taste_sync
- Phase6BatchCRecentSessionsAndStreamingTests
- SoundSynthesizer
- DynamicMovieCatalogueTests
- UserIdentityLinkModelTests
- views.py
- RecoveryHandoffReliabilityTests
- dependencies
- GuestRecoveryAPITests
- mail_backends.py
- BoutiqueManifestCompilationTests
- eslint.config.js
- diagnose_lan_connectivity.sh
- SoloQuickPickViewTests
- RecentSessionsTests
- ScoringServiceTestCase
- ProposalExecutionWorker
- SecretRedactionFilter
- .score
- tmdb_rate_limiter.py
- .reconcile
- DiscoverPage.tsx
- StreamingFilterAuditTests
- Batch5PersonalizationEvaluationTests
- CandidateRetrievalAndEligibilityTests
- devDependencies
- Command
- Pre1990ReleasePeriodFilterTests
- create_session_invitation
- SwipeFailureRecoveryAndEdgeCaseTests
- admin.py
- PollTmdbChangesCommandTests
- CorrectSyntheticM1RecordsTest
- PasswordResetSecurityTests
- flick-frontend/package.json
- production_settings.py
- SessionInvitePreviewTests
- _validate_candidate
- SuperLikePersistenceAndAttributionTests
- MovieSerializer
- IntelligenceModelsTestCase
- MotionAndSessionRegressionAuditTests
- InteractionLogProcessingStatusTests
- StalenessSweepCheckpoint
- PaginationAndResourceLimitTests
- _is_analytics_opted_out
- TestReliabilityAndRetrieval
- CoreUserExperienceRepairTests
- batch_sync_prelaunch.py
- GuestConversionConcurrencyTests
- DiscoverTests
- .sync_pending_taste_profile
- TokenAuthMiddleware
- vite.config.ts
- SessionInvitation
- 4xx — Client-Side Errors
- calculate_preference_score
- IndianCatalogueCoverageReport
- EmailVerificationTests
- .handle
- RedisRateLimiterUnavailableError
- LimitValidationTest
- parse_retry_after
- vercel.json
- record_first_touch_acquisition
- Flick — HTTP Status Codes, Server Logs & Error-Handling Reference
- Command
- verify-batch-b-browser.js
- LocalizedGenreRetrievalTests
- WatchlistTests
- Movie
- Command
- Command
- RecommendationDiscoveryTests
- .record_swipe_response
- GuestActivityMiddleware
- .test_concurrent_duplicate_submissions_by_single_user
- .test_concurrent_duplicate_submissions_race_condition
- GuestConversionDataIntegrityTests
- TMDBOutboundHeaderPropagationTests
- DatabaseConcurrencyAndSwipeReliabilityTests
- MovieTagRelation
- seed_genres.py
- seed_providers.py
- MockWebSocket
- 4. Deciphering Server Logs & Trailing Numbers
- invite.js
- MockWebSocket
- MockWebSocket
- Command
- RegisterSerializer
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
- `Anatomy of a Django/Daphne Access Log` --references--> `CorrelationIdMiddleware`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/middleware.py
- `Worker Leases, Fencing Tokens & Heartbeats` --references--> `StaleLeaseOwnershipError`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/catalogue_queue.py
- `HTTP 403 Forbidden` --references--> `transition_movie_classification()`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/services/movie_mutations.py
- `2. Secret Redaction Filter (`core/logging.py`)` --references--> `SecretRedactionFilter`  [INFERRED]
  docs/HTTP_STATUS_AND_ERROR_HANDLING_GUIDE.md → backend/core/logging.py
- `Architecture & Data Decisions` --references--> `InteractionLog`  [INFERRED]
  tasks/plan.md → backend/core/models.py

## Import Cycles
- None detected.

## Communities (218 total, 133 thin omitted)

### Community 2 - "trackEvent"
Cohesion: 0.06
Nodes (76): App(), AuthRecoveryPrompt(), AuthRecoveryPromptProps, ProvisionContinuationScreen(), ProvisionContinuationScreenProps, identifyUser(), resetAnalyticsIdentity(), trackEvent() (+68 more)

### Community 4 - "_make_movie"
Cohesion: 0.12
Nodes (4): _guard_pass(), _make_movie(), _mock_tmdb_response(), TMDBVerificationPipelineTest

### Community 5 - "SecretRedactionLoggerTests"
Cohesion: 0.13
Nodes (3): CorrelationIdFilter, SecretRedactionFormatter, SecretRedactionLoggerTests

### Community 6 - "GuestConversionValidationAndRejectionTests"
Cohesion: 0.07
Nodes (3): GuestConversionRecoverySecurityTests, GuestConversionSuccessTests, GuestConversionValidationAndRejectionTests

### Community 8 - "Session"
Cohesion: 0.03
Nodes (30): CollaborativeAgreement, Session, SessionOccasionState, calculate_screening_affinity(), normalize_user_preferences(), ConflictingResponseError, OutOfOrderResponseError, ActiveManifestImmutableError (+22 more)

### Community 9 - "vitest"
Cohesion: 0.04
Nodes (44): ErrorBoundary, Props, State, SessionPage(), SessionsListPage(), mockCuratorMovie, mockApiRequest, sampleItems (+36 more)

### Community 10 - "SessionPage.tsx"
Cohesion: 0.05
Nodes (68): CuratorsDoubleFeatureProps, FilmCardProps, DeckCardSkeleton(), MatchItemSkeleton(), MovieCardSkeleton(), ShelfSkeleton(), Skeleton(), SkeletonProps (+60 more)

### Community 11 - "attribution.py"
Cohesion: 0.13
Nodes (7): AnalyticsIdentity, RoomAnalyticsRef, SessionJoinAttribution, attribute_session_join(), compute_is_net_new_user(), get_or_create_room_ref(), normalize_channel()

### Community 12 - "get_correlation_id"
Cohesion: 0.15
Nodes (7): get_correlation_id(), CorrelationIdConcurrencyTests, run_all(), worker(), async_view(), __init__(), failing_view()

### Community 13 - "router.tsx"
Cohesion: 0.11
Nodes (32): AccountSettingsPage, AnimatedRoutes(), AppRouter(), AutoJoin, CreateSessionPage, DiscoverPage, EntryPage, ForgotPasswordPage (+24 more)

### Community 15 - "HomePage.tsx"
Cohesion: 0.05
Nodes (51): AmbientCardBackdrop(), AmbientCardBackdropProps, AmbientPosterBackdropProps, CinemaAdmissionTicket(), CinemaAdmissionTicketProps, CinemaSalonPass(), CinemaSalonPassProps, ComputedLayout (+43 more)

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

### Community 22 - "WebSocketRevocationTests"
Cohesion: 0.08
Nodes (8): broadcast_credential_revocation(), WebSocketRevocationTests, run(), run(), run(), run(), run(), run()

### Community 23 - "Batch3WorkerIntegrationTests"
Cohesion: 0.08
Nodes (3): _beat(), reset_handlers(), Batch3WorkerIntegrationTests

### Community 24 - "apiRequest"
Cohesion: 0.06
Nodes (57): 1. The `ApiError` Class, 2. Automatic Error Message Extraction, 3. Automatic Session Expiration Handling (401 Interceptor), 4. Empty States vs. Actual Errors, Frontend Error Handling (`api.ts` & React), AuthShell(), generateUsernameSuggestions(), getPasswordStrength() (+49 more)

### Community 26 - "permissions.py"
Cohesion: 0.15
Nodes (4): configure_sqlite_pragmas(), CoreConfig, CoreConfig, IsOwner

### Community 27 - "CatalogueFuzzySearchTests"
Cohesion: 0.05
Nodes (12): apply_local_catalogue_search(), _build_anchor_queries(), collapse_whitespace(), damerau_levenshtein_distance(), _extract_credit_names(), _fetch_bounded_title_candidates(), _fetch_credit_match_ids(), _matches_credit_name() (+4 more)

### Community 28 - "tmdb.py"
Cohesion: 0.07
Nodes (32): filter_tmdb_results(), is_explicit_tmdb_item(), discover_movies(), _fetch(), fetch_cached_tmdb(), format_tmdb_movie(), _generate_person_query_variants(), get_enhanced_movie_details() (+24 more)

### Community 29 - "IntelligenceWorkerProcess"
Cohesion: 0.08
Nodes (3): Command, IntelligenceWorkerProcess, register_handler()

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+11 more)

### Community 31 - "motion.ts"
Cohesion: 0.05
Nodes (50): BoundedOverscroll(), BoundedOverscrollProps, ACTION_TIMING, backdropVariants, backdropVariantsReduced, bottomSheetVariants, computeBoundedOverscroll(), dialogVariants (+42 more)

### Community 33 - "ProfilePage.tsx"
Cohesion: 0.07
Nodes (50): BottomNav(), BottomNavProps, NavTab, CinemaHeader(), CinemaHeaderProps, inferNavTab(), FLICK_LOGOS, getSavedTheme() (+42 more)

### Community 34 - "manifest.json"
Cohesion: 0.12
Nodes (15): background_color, categories, description, display, icons, lang, name, orientation (+7 more)

### Community 36 - "Stage3EndToEndProductValidationTests"
Cohesion: 0.05
Nodes (4): CollaborativeDeckScorer, ScoredCandidate, RoomRecommendationScenariosTestCase, Stage3EndToEndProductValidationTests

### Community 40 - "backend/package.json"
Cohesion: 0.36
Nodes (7): devDependencies, autoprefixer@^10.4.23, postcss@^8.5.6, tailwindcss@^4.1.18, tailwindcss, autoprefixer, postcss

### Community 43 - "AffinityEvaluationTests"
Cohesion: 0.07
Nodes (3): calculate_questionnaire_similarity(), calculate_taste_compatibility(), AffinityEvaluationTests

### Community 47 - "TasteEngineService"
Cohesion: 0.04
Nodes (20): SemanticMoodVector, build_movie_embedding_text(), compute_weighted_centroid(), cosine_similarity(), _invalidate_mood_cache_signal(), is_valid_vector(), l2_normalize(), register_embedding_signals() (+12 more)

### Community 48 - ".link_guest_to_user"
Cohesion: 0.09
Nodes (4): DuplicateIdentityLinkError, HistoricalReconciliationServiceTests, IdentityLinkingServiceTests, SwipeUndoViewInverseParityTests

### Community 49 - "test_observability_and_security.py"
Cohesion: 0.08
Nodes (6): Command, is_explicit_adult_content(), check_deterministic_identity(), normalize_title(), _contains_cues(), ContentSafetyFilterTests

### Community 51 - "InteractionLog"
Cohesion: 0.03
Nodes (50): InteractionLog, Meta, MovieKeyword, MovieTag, UserIdentityLink, LinkType, Meta, UserMovieExposure (+42 more)

### Community 53 - "Swipe"
Cohesion: 0.04
Nodes (33): GuestProfile, Meta, GuestProvisioningIdempotency, Meta, SessionChemistry, Meta, Swipe, Meta (+25 more)

### Community 54 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 56 - "2xx — Successful Responses"
Cohesion: 0.13
Nodes (15): 2xx — Successful Responses, 3. Complete HTTP Status Code Guide, 3xx — Redirection & Caching, 5xx — Server-Side & Upstream Errors, HTTP 200 OK, HTTP 201 Created, HTTP 202 Accepted, HTTP 204 No Content (+7 more)

### Community 57 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 61 - "CorrelationIdMiddleware"
Cohesion: 0.10
Nodes (4): reset_correlation_id(), set_correlation_id(), CorrelationIdMiddleware, CorrelationIdMiddlewareTests

### Community 62 - "generate_recovery_code"
Cohesion: 0.18
Nodes (4): generate_recovery_code(), hash_recovery_code(), GuestProvisionView, _safe_analytics_id()

### Community 67 - "batch3_handlers.py"
Cohesion: 0.22
Nodes (3): handle_full_reconciliation(), handle_sync_changes_feed(), to_json_safe()

### Community 72 - "set_redis_client"
Cohesion: 0.10
Nodes (3): set_redis_client(), TMDBRateLimiterProductionFailClosedTests, TMDBRateLimiterRedisLuaMockTests

### Community 73 - "TMDBTimeoutError"
Cohesion: 0.09
Nodes (9): get_movie_watch_providers(), get_or_create_movie_from_tmdb(), redact_sensitive_params(), sync_tmdb_movies_for_criteria(), TMDBAPIError, TMDBServiceError, TMDBTimeoutError, StreamingOptionsRemediationTests (+1 more)

### Community 79 - "9. Practical Troubleshooting Playbook"
Cohesion: 0.12
Nodes (17): 10. `502 Bad Gateway`, 11. `503 Service Unavailable`, 12. `504 Gateway Timeout`, 13. `ConnectionResetError(54, 'Connection reset by peer')`, 14. `ECONNREFUSED 127.0.0.1:8000`, 15. `AbortError: The operation was aborted`, 16. `CatalogueJob status = failed_permanent`, 1. `200 55` (+9 more)

### Community 80 - "test_guest_api.py"
Cohesion: 0.15
Nodes (6): calculate_entropy_bits(), canonicalize_recovery_code(), compute_recovery_lookup_digest(), dummy_verify_recovery_code(), get_recovery_hmac_key(), verify_recovery_code()

### Community 85 - "tutorial.ts"
Cohesion: 0.19
Nodes (19): ANON_ID_STORAGE_KEY, formatTourStorageKey(), generateAnonymousId(), getOrCreateAnonymousBrowserId(), getTourStatus(), getTourStorageKey(), hasSeenTour(), isTourCompletionStatus() (+11 more)

### Community 86 - "get_tmdb_session"
Cohesion: 0.13
Nodes (5): _create_tmdb_session(), get_tmdb_session(), reset_tmdb_session(), Phase6BatchCTMDBReliabilityTests, worker()

### Community 89 - "evaluate_eligibility_predicates"
Cohesion: 0.06
Nodes (7): validate_movie_language(), MovieQuerySet, evaluate_eligibility_predicates(), EligibilityPredicatesOptionBTests, LanguageValidationTests, MovieEligibilityModelAndSignalTests, MovieQuerySetRestrictionTests

### Community 91 - "Match"
Cohesion: 0.02
Nodes (18): Match, Meta, SessionStats, AdminCommandSecurityTests, AuthenticationAndPermissionTests, ConcurrencyAndAtomicityTests, EndpointAndAdminHardeningTests, GenreIntegrationTests (+10 more)

### Community 92 - "acquire_tmdb_token"
Cohesion: 0.10
Nodes (4): acquire_tmdb_token(), get_rate_limiter_status(), reset_rate_limiter(), TMDBRateLimiterInMemoryTests

### Community 97 - "_assert_safe_local_database"
Cohesion: 0.18
Nodes (6): _assert_safe_local_database(), _resolve_canonical_db_path(), DryRunImmutabilityTest, SafetyGuardDebugFalseTest, SafetyGuardEngineTest, SafetyGuardPathTest

### Community 98 - "SemanticEmbeddingService"
Cohesion: 0.08
Nodes (8): Command, compute_source_hash(), _configured_api_key(), EmbeddingAPIError, EmbeddingConfigurationError, GeminiEmbeddingClient, SemanticEmbeddingService, GeminiClientAndBackfillTests

### Community 99 - "DeckAdvancementService"
Cohesion: 0.06
Nodes (10): DeckAdvancementService, DeckStateError, InvalidCardIndexError, StaleManifestError, UndoNotPermittedError, DeckStateConcurrencyTests, DeckStateFunctionalTests, DeckCardDeliveryView (+2 more)

### Community 101 - "SwipeSerializer"
Cohesion: 0.33
Nodes (3): SwipeSerializer, Meta, _safe_analytics_callback()

### Community 108 - "django_db"
Cohesion: 0.02
Nodes (48): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+40 more)

### Community 110 - ".schedule_taste_sync"
Cohesion: 0.17
Nodes (3): _run(), WatchlistDetailView, WatchlistView

### Community 116 - "views.py"
Cohesion: 0.02
Nodes (62): MatchReaction, Meta, MovieExposure, StandardResultsSetPagination, SwipeHistoryPagination, calculate_session_statistics(), AuthRateThrottle, GuestProvisionThrottle (+54 more)

### Community 118 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, canvas-confetti@^1.9.4, framer-motion@^12.31.0, lucide-react@^0.577.0, material-symbols@^0.40.2, posthog-js@^1.319.0, qrcode@^1.5.4, react@^19.2.0 (+8 more)

### Community 123 - "eslint.config.js"
Cohesion: 0.15
Nodes (12): eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, typescript-eslint@^8.46.4, eslint, @eslint/js (+4 more)

### Community 128 - "ProposalExecutionWorker"
Cohesion: 0.03
Nodes (22): Command, ConstraintExpansionProposal, Meta, ProposalOutboxMessage, Meta, ConstraintExpansionProposalSerializer, Meta, ProposalExecutionWorker (+14 more)

### Community 129 - "SecretRedactionFilter"
Cohesion: 0.16
Nodes (6): SecretRedactionFilter, 1. Custom Exception Handler (`backend/backend/exceptions.py`), 2. Secret Redaction Filter (`core/logging.py`), 3. Request Correlation ID Middleware (`core/middleware.py`), 6. Flick-Specific Error Handling Architecture, Backend Error Handling (DRF, Exceptions & Middleware)

### Community 131 - "tmdb_rate_limiter.py"
Cohesion: 0.16
Nodes (7): calculate_cooldown_with_jitter(), get_redis_client(), is_production(), record_tmdb_429(), _redis_eval_acquire(), _redis_eval_record_429(), _redis_eval_status()

### Community 132 - ".reconcile"
Cohesion: 0.13
Nodes (3): Command, map_swipe_reaction(), reconcile_historical_interactions()

### Community 133 - "DiscoverPage.tsx"
Cohesion: 0.03
Nodes (92): AmbientPosterBackdrop(), CuratorsDoubleFeature(), DoubleFeatureResponse, FilmCard(), ActionButton(), ActionButtonProps, IconTransition(), IconTransitionProps (+84 more)

### Community 136 - "CandidateRetrievalAndEligibilityTests"
Cohesion: 0.04
Nodes (4): FilmNoirClassifier, _link_streaming_availability(), resolve_streaming_provider_ids(), CandidateRetrievalAndEligibilityTests

### Community 137 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, jsdom@^30.1.3, tailwindcss@^4.1.18, @testing-library/jest-dom@^7.0.1, @testing-library/react@^16.3.3, @types/node@^24.10.1, @types/react-dom@^19.2.3, typescript@~5.9.3 (+6 more)

### Community 140 - "create_session_invitation"
Cohesion: 0.20
Nodes (4): AccountAcquisition, create_session_invitation(), generate_opaque_invite_id(), get_or_create_analytics_id()

### Community 142 - "admin.py"
Cohesion: 0.20
Nodes (11): CustomUserAdmin, GenreAdmin, MatchAdmin, MovieAdmin, MovieStreamingAvailabilityAdmin, SessionAdmin, SessionStatsAdmin, StreamingProviderAdmin (+3 more)

### Community 144 - "CorrectSyntheticM1RecordsTest"
Cohesion: 0.12
Nodes (5): Command, _inspect_target_records(), _resolve_staff_user(), CorrectSyntheticM1RecordsTest, _guard_pass()

### Community 145 - "PasswordResetSecurityTests"
Cohesion: 0.07
Nodes (3): EmailOrUsernameModelBackend, AuthenticationLoggingSecurityTests, PasswordResetSecurityTests

### Community 146 - "flick-frontend/package.json"
Cohesion: 0.22
Nodes (8): @types/canvas-confetti@^1.9.0, @types/react@^19.2.5, name, private, type, version, @types/canvas-confetti, @types/react

### Community 147 - "production_settings.py"
Cohesion: 0.16
Nodes (3): scrub_sentry_event(), scrub_value(), SentryScrubberTests

### Community 151 - "MovieSerializer"
Cohesion: 0.10
Nodes (6): MovieSerializer, Meta, MovieDetailMetadataTests, CompleteCatalogueView, SoloQuickPickView, YourArchiveView

### Community 157 - "_is_analytics_opted_out"
Cohesion: 0.29
Nodes (3): generate_session_code(), _is_analytics_opted_out(), _safe_room_ref()

### Community 160 - "batch_sync_prelaunch.py"
Cohesion: 0.27
Nodes (3): Command, _make_session(), _tmdb_get()

### Community 164 - "TokenAuthMiddleware"
Cohesion: 0.29
Nodes (3): get_user_from_token_key(), TokenAuthMiddleware, TokenAuthMiddlewareStack()

### Community 165 - "vite.config.ts"
Cohesion: 0.22
Nodes (6): @tailwindcss/vite@^4.1.18, vite@^7.2.4, @vitejs/plugin-react@^5.1.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 166 - "SessionInvitation"
Cohesion: 0.29
Nodes (3): SessionInvitation, Meta, record_invitation_opened()

### Community 167 - "4xx — Client-Side Errors"
Cohesion: 0.18
Nodes (11): 4xx — Client-Side Errors, HTTP 400 Bad Request, HTTP 401 Unauthorized, HTTP 403 Forbidden, HTTP 404 Not Found, HTTP 405 Method Not Allowed, HTTP 408 Request Timeout, HTTP 409 Conflict (+3 more)

### Community 172 - "RedisRateLimiterUnavailableError"
Cohesion: 0.29
Nodes (5): RedisRateLimiterUnavailableError, 1. The Movie Database (TMDB), 2. Redis, 3. PostgreSQL & SQLite, External Service Failure Modes (TMDB, Redis, Postgres)

### Community 178 - "Flick — HTTP Status Codes, Server Logs & Error-Handling Reference"
Cohesion: 0.10
Nodes (19): 10. Glossary of Key Technical Terms, 1. Quick-Reference Cheat Sheet, 2. What Are HTTP Status Codes?, 5. Deep Dive: HTTP 304 Not Modified & Caching, 7. Background Queue & Worker Numbers, 8. Frontend & Build-Related Numbers, At a Glance: What Do These Numbers Mean?, Conditional Requests (ETag & Last-Modified) (+11 more)

### Community 180 - "verify-batch-b-browser.js"
Cohesion: 0.21
Nodes (5): puppeteer-core@^25.16.0, SCREENSHOT_DIR, SCREENSHOT_DIR, SCREENSHOT_DIR, puppeteer-core

### Community 181 - "LocalizedGenreRetrievalTests"
Cohesion: 0.09
Nodes (3): LocalizedGenreRetrievalTests, fake_ingest(), fake_ingest()

### Community 184 - "Movie"
Cohesion: 0.04
Nodes (39): Command, Command, CatalogueJob, JobType, Meta, Status, Genre, Movie (+31 more)

### Community 204 - "4. Deciphering Server Logs & Trailing Numbers"
Cohesion: 0.29
Nodes (7): 4. Deciphering Server Logs & Trailing Numbers, Anatomy of a Django/Daphne Access Log, What Do the Trailing Numbers Mean? (The 55 vs 1989 Mystery), Why does `/api/curators-selection/` show `200 1989`?, Why does `/api/users/profile/` show `200 55`?, Why does `GET /api/movies/` show `304 -` or `304 0`?, WSGI vs ASGI Logging Differences

### Community 313 - "PostgreSQLQueueConcurrencyTests"
Cohesion: 0.12
Nodes (3): PostgreSQLQueueConcurrencyTests, do_enqueue(), worker_task()

## Knowledge Gaps
- **133 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Movie` connect `Movie` to `TestIngestionAndProvenance`, `_make_movie`, `Session`, `run_staleness_sweep`, `.claim_jobs`, `DoubleFeatureService`, `transition_movie_classification`, `Batch3WorkerIntegrationTests`, `SessionLifecycleAndQuestionnaireRecoveryTests`, `CatalogueFuzzySearchTests`, `tmdb.py`, `HardConstraintFilter`, `Stage3EndToEndProductValidationTests`, `Phase6BatchBBackendTests`, `PreferenceAndManifestCorrectnessTests`, `AffinityEvaluationTests`, `ScreeningSessionResultsAndStatsPersistenceTests`, `TmdbChangesService`, `TasteEngineService`, `.link_guest_to_user`, `test_observability_and_security.py`, `InteractionLog`, `SoloQuickPickRetrievalAndMoodTests`, `Swipe`, `TestIndianLanguageDiscovery`, `.get_deck`, `DiscoverView`, `TMDBTimeoutError`, `DeckStateAPITests`, `FunctionalAndMobileAuditVerificationTests`, `SoloQuickPickService`, `PrivacySafeInviteAttributionTests`, `evaluate_eligibility_predicates`, `Match`, `ClassicVaultEraFilterTests`, `rank_candidates_for_user`, `_assert_safe_local_database`, `SemanticEmbeddingService`, `DeckAdvancementService`, `SessionHistoryTests`, `ArchiveShelvesService`, `django_db`, `.schedule_taste_sync`, `Phase6BatchCRecentSessionsAndStreamingTests`, `DynamicMovieCatalogueTests`, `views.py`, `BoutiqueManifestCompilationTests`, `SoloQuickPickViewTests`, `ScoringServiceTestCase`, `ProposalExecutionWorker`, `StreamingFilterAuditTests`, `Batch5PersonalizationEvaluationTests`, `CandidateRetrievalAndEligibilityTests`, `Command`, `Pre1990ReleasePeriodFilterTests`, `SwipeFailureRecoveryAndEdgeCaseTests`, `admin.py`, `PollTmdbChangesCommandTests`, `CorrectSyntheticM1RecordsTest`, `_validate_candidate`, `SuperLikePersistenceAndAttributionTests`, `MovieSerializer`, `IntelligenceModelsTestCase`, `MotionAndSessionRegressionAuditTests`, `InteractionLogProcessingStatusTests`, `PaginationAndResourceLimitTests`, `TestReliabilityAndRetrieval`, `CoreUserExperienceRepairTests`, `batch_sync_prelaunch.py`, `DiscoverTests`, `.handle`, `LimitValidationTest`, `LocalizedGenreRetrievalTests`, `WatchlistTests`, `RecommendationDiscoveryTests`, `.record_swipe_response`, `GuestConversionDataIntegrityTests`, `DatabaseConcurrencyAndSwipeReliabilityTests`, `PostgreSQLQueueConcurrencyTests`?**
  _High betweenness centrality (0.263) - this node is a cross-community bridge._
- **Are the 154 inferred relationships involving `Movie` (e.g. with `Command` and `Command`) actually correct?**
  _`Movie` has 154 INFERRED edges - model-reasoned connections that need verification._
- **Should `.enqueue` be split into smaller, more focused modules?**
  _Cohesion score 0.10507246376811594 - nodes in this community are weakly interconnected._
- **Why does `Frontend Error Handling (`api.ts` & React)` connect `apiRequest` to `SecretRedactionFilter`?**
  _High betweenness centrality (0.244) - this node is a cross-community bridge._
- **Are the 96 inferred relationships involving `Session` (e.g. with `MatchConsumer` and `SessionDetailSerializer`) actually correct?**
  _`Session` has 96 INFERRED edges - model-reasoned connections that need verification._
- **Should `SessionDetailSerializer` be split into smaller, more focused modules?**
  _Cohesion score 0.10276679841897234 - nodes in this community are weakly interconnected._
- **Why does `apiRequest()` connect `apiRequest` to `ProfilePage.tsx`, `trackEvent`, `DiscoverPage.tsx`, `vitest`, `SessionPage.tsx`, `HomePage.tsx`, `ConstraintExhaustionNoticeModal.tsx`, `motion.ts`?**
  _High betweenness centrality (0.244) - this node is a cross-community bridge._