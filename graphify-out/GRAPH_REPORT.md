# Graph Report - flick-app  (2026-11-30)

## Corpus Check
- 363 files · ~494,769 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 15 file(s) not represented in the graph (top: (none) 10, .example 2, .css 2)

## Summary
- 5215 nodes · 12587 edges · 196 communities (106 shown, 90 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 1363 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a62386ab`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- motion.ts
- MergeConflictError
- trackEvent
- _ingest_tmdb_results
- _make_movie
- ProposalExecutionWorker
- GuestConversionValidationAndRejectionTests
- WebSocketAuthenticationAndAuthorizationTests
- HardConstraints
- vitest
- DiscoverPage.tsx
- SessionPage.tsx
- FunctionalAndMobileAuditVerificationTests
- FrictionlessOnboardingConcurrencyTests
- run_staleness_sweep
- tutorialSystem.test.tsx
- handle_catalogue_classification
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
- CatalogueJob
- compilerOptions
- remotion-studio/package.json
- MatchConsumer
- ProfilePage.tsx
- manifest.json
- CandidateRetrievalAndEligibilityTests
- UserPreferenceData
- Phase6BatchBBackendTests
- django_db
- tmdb_rate_limiter.py
- backend/package.json
- AuthenticationAndPermissionTests
- is_explicit_adult_content
- SessionDetailSerializer
- GuestSecurityHMACAndVerificationTests
- ScreeningSessionResultsAndStatsPersistenceTests
- record-video-1.cjs
- InteractionLog
- .link_guest_to_user
- Batch3WorkerIntegrationTests
- .sync_pending_taste_profile
- ProposalAPITestCase
- Pre1990ReleasePeriodFilterTests
- merge_guest_activity
- scripts
- UniversalLocalNetworkDevConfigurationTests
- 2xx — Successful Responses
- React + TypeScript + Vite
- vercel.json
- .generate_targeted_discovery_plan
- test_recommendation_evaluation.py
- django_conf
- .create_proposal
- sw.js
- .get_deck
- .compile_manifest
- tsconfig.json
- Session
- GuestActivityTrackingTests
- tmdb_changes.py
- api.ts
- tmdb_ingestion.py
- TMDBTimeoutError
- TMDBRateLimiterInMemoryTests
- 9. Practical Troubleshooting Playbook
- record-video-2-revised.cjs
- Phase1EndToEndScenarioTestCase
- set_redis_client
- MatchListFilteringSecurityTests
- PrivacySafeInviteAttributionTests
- TestIndianLanguageDiscovery
- get_tmdb_session
- handle_catalogue_classification
- evaluate_eligibility_predicates
- Video2Friends.tsx
- tests.py
- generate-carousel.mjs
- SecretRedactionFilter
- ProposalExecutionWorker
- AdminCommandSecurityTests
- _assert_safe_local_database
- SemanticEmbeddingService
- Stage3EndToEndProductValidationTests
- compute_recovery_lookup_digest
- views.py
- reap_abandoned_guests
- canonicalize_recovery_code
- SessionHistoryTests
- ArchiveShelvesService
- SessionExpandConstraintsView
- SessionJoiningTests
- models.py
- SwipeAndMatchingTests
- SoloQuickPickRetrievalAndMoodTests
- SettingsSecurityTests
- SoundSynthesizer
- test_observability_and_security.py
- DynamicMovieCatalogueTests
- UserIdentityLinkModelTests
- core/urls.py
- attribute_session_join
- get_or_create_room_ref
- InteractionLogProcessingStatusTests
- os
- Brag Plan: Flick (Vertical Launch Edition)
- .enqueue
- ConstraintExpansionProposalSerializer
- diagnose_lan_connectivity.sh
- SoloQuickPickViewTests
- cosine_similarity
- .handle
- GuestProfileModelTests
- AccountAcquisition
- SessionInvitation
- HomePage.tsx
- StreamingFilterAuditTests
- record-clips.cjs
- flick-frontend/package.json
- .schedule_taste_sync
- consumers.py
- GuestRecoveryConcurrencyTests
- GuestProvisioningIdempotency
- admin.py
- Batch5PersonalizationEvaluationTests
- CorrectSyntheticM1RecordsTest
- PasswordResetSecurityTests
- dependencies
- 2xx — Successful Responses
- SessionInvitePreviewTests
- _validate_candidate
- SuperLikePersistenceAndAttributionTests
- MovieSerializer
- IntelligenceModelsTestCase
- MotionAndSessionRegressionAuditTests
- SoloQuickPickService
- 5. Deep Dive: HTTP 304 Not Modified & Caching
- MockWebSocket
- handle_recompute_taste_profile
- MockWebSocket
- CoreUserExperienceRepairTests
- batch_sync_prelaunch.py
- GuestConversionConcurrencyTests
- GuestProvisioningAPITests
- .test_authenticated_connection_joins_user_group
- .test_recovery_broadcasts_revocation_event_to_user_group
- .test_affected_websocket_closes_with_code_4001
- 4xx — Client-Side Errors
- DeckStateAPITests
- .test_unrelated_users_sockets_remain_connected
- .test_disconnect_removes_connection_from_group
- .handle
- LimitValidationTest
- vercel.json
- Flick — HTTP Status Codes, Server Logs & Error-Handling Reference
- Command
- verify-batch-b-browser.js
- 6. Flick-Specific Error Handling Architecture
- Command
- retrieval.py
- 7. Background Queue & Worker Numbers
- sunday-metrics.mjs
- Movie
- SwipeUndoView
- DatabaseConcurrencyAndSwipeReliabilityTests
- Match
- 4. Deciphering Server Logs & Trailing Numbers
- invite.js
- MockWebSocket
- InMemoryTokenBucket
- .record_swipe_response
- Hyperframes Composition Brief: Flick (Vertical)
- GuestActivityMiddleware
- .process_one_job
- .test_postgresql_skip_locked_concurrent_interaction_logs_zero_overlap

## God Nodes (most connected - your core abstractions)
1. `Movie` - 263 edges
2. `Session` - 158 edges
3. `Genre` - 122 edges
4. `Swipe` - 92 edges
5. `apiRequest()` - 91 edges
6. `InteractionLog` - 89 edges
7. `UserPreferenceData` - 80 edges
8. `UserTasteProfile` - 77 edges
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

## Communities (196 total, 90 thin omitted)

### Community 0 - "motion.ts"
Cohesion: 0.03
Nodes (71): ActionButtonProps, SharedElementProps, BeforeInstallPromptEvent, isIosSafari(), isRecentlyDismissed(), isStandalone(), PwaInstallPrompt(), CurtainCallMatchModal() (+63 more)

### Community 1 - "MergeConflictError"
Cohesion: 0.22
Nodes (3): MergeConflictError, MergeInputError, GuestMergeView

### Community 2 - "trackEvent"
Cohesion: 0.06
Nodes (73): App(), AnimatedFlickLogo(), AnimatedFlickLogoProps, CinematicLoader(), CinematicLoaderProps, identifyUser(), registerAttributionSuperProperties(), resetAnalyticsIdentity() (+65 more)

### Community 4 - "_make_movie"
Cohesion: 0.11
Nodes (5): DryRunImmutabilityTest, _guard_pass(), _make_movie(), _mock_tmdb_response(), TMDBVerificationPipelineTest

### Community 6 - "GuestConversionValidationAndRejectionTests"
Cohesion: 0.07
Nodes (3): GuestConversionRecoverySecurityTests, GuestConversionSuccessTests, GuestConversionValidationAndRejectionTests

### Community 8 - "HardConstraints"
Cohesion: 0.04
Nodes (8): CandidatePool, HardConstraints, ManifestPrioritizationTests, LocalizedGenreRetrievalTests, fake_ingest(), fake_ingest(), ManifestLearnedFeedbackIntegrationTests, ReproducibilityAndPersistenceTests

### Community 9 - "vitest"
Cohesion: 0.03
Nodes (48): ErrorBoundary, Props, State, FLICK_LOGOS, getSavedTheme(), getSystemTheme(), Theme, ThemeContext (+40 more)

### Community 10 - "DiscoverPage.tsx"
Cohesion: 0.04
Nodes (64): BoundedOverscroll(), BoundedOverscrollProps, SharedElement(), formatRuntime(), toHeroBackdropUrl(), computeBoundedOverscroll(), OVERSCROLL_CONFIG, usePrefersReducedMotion() (+56 more)

### Community 11 - "SessionPage.tsx"
Cohesion: 0.07
Nodes (46): DeckCardSkeleton(), MatchItemSkeleton(), MovieCardSkeleton(), ShelfSkeleton(), Skeleton(), SkeletonProps, StreamingItemSkeleton(), Provider (+38 more)

### Community 13 - "FrictionlessOnboardingConcurrencyTests"
Cohesion: 0.15
Nodes (6): FrictionlessOnboardingConcurrencyTests, worker(), worker(), worker(), merge_worker(), thread_b()

### Community 14 - "run_staleness_sweep"
Cohesion: 0.07
Nodes (5): Command, StalenessSweepCheckpoint, Meta, run_staleness_sweep(), StalenessSweepTests

### Community 15 - "tutorialSystem.test.tsx"
Cohesion: 0.06
Nodes (45): ComputedLayout, computeTourLayout(), findVisibleTarget(), GestureHintCue(), getClampedTooltipWidth(), getViewportSize(), isFixedOrStickyElement(), isSameLayout() (+37 more)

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
Cohesion: 0.06
Nodes (5): transition_movie_classification(), update_movie_metadata(), _validate_field_provenance_updates(), MovieMutationsTestCase, QueueLifecycleAndProvenanceCorrectionTest

### Community 24 - "apiRequest"
Cohesion: 0.05
Nodes (77): 1. The `ApiError` Class, 2. Automatic Error Message Extraction, 3. Automatic Session Expiration Handling (401 Interceptor), 4. Empty States vs. Actual Errors, Frontend Error Handling (`api.ts` & React), AccountSettingsPage, AnimatedRoutes(), AppRouter() (+69 more)

### Community 26 - "permissions.py"
Cohesion: 0.15
Nodes (4): configure_sqlite_pragmas(), CoreConfig, CoreConfig, IsOwner

### Community 27 - "CatalogueFuzzySearchTests"
Cohesion: 0.05
Nodes (15): apply_local_catalogue_search(), _build_anchor_queries(), collapse_whitespace(), damerau_levenshtein_distance(), _extract_credit_names(), _fetch_bounded_title_candidates(), _fetch_credit_match_ids(), _has_pg_trgm() (+7 more)

### Community 28 - "tmdb.py"
Cohesion: 0.06
Nodes (36): filter_tmdb_results(), is_explicit_tmdb_item(), _contains_cues(), discover_movies(), _fetch(), fetch_cached_tmdb(), format_tmdb_movie(), _generate_person_query_variants() (+28 more)

### Community 29 - "CatalogueJob"
Cohesion: 0.04
Nodes (22): Command, register_handler(), _build_candidate_queryset(), CatalogueJob, JobType, Meta, Status, handle_full_reconciliation() (+14 more)

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+11 more)

### Community 31 - "remotion-studio/package.json"
Cohesion: 0.11
Nodes (22): author, dependencies, playwright@^1.65.1, react@^19.3.1, react-dom@^19.3.1, remotion@^4.0.547, @remotion/bundler@^4.0.547, @remotion/cli@^4.0.547 (+14 more)

### Community 33 - "ProfilePage.tsx"
Cohesion: 0.07
Nodes (46): BottomNav(), BottomNavProps, NavTab, CinemaHeader(), CinemaHeaderProps, inferNavTab(), formatVerdictLabel(), MatchedMovieLogItem (+38 more)

### Community 34 - "manifest.json"
Cohesion: 0.12
Nodes (15): background_color, categories, description, display, icons, lang, name, orientation (+7 more)

### Community 36 - "UserPreferenceData"
Cohesion: 0.04
Nodes (7): CollaborativeDeckScorer, ScoredCandidate, IndividualRelevanceScorer, MovieIntelligenceData, UserPreferenceData, RoomRecommendationScenariosTestCase, ScoringServiceTestCase

### Community 38 - "django_db"
Cohesion: 0.04
Nodes (27): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+19 more)

### Community 39 - "tmdb_rate_limiter.py"
Cohesion: 0.09
Nodes (10): acquire_tmdb_token(), calculate_cooldown_with_jitter(), get_rate_limiter_status(), get_redis_client(), is_production(), record_tmdb_429(), _redis_eval_acquire(), _redis_eval_record_429() (+2 more)

### Community 40 - "backend/package.json"
Cohesion: 0.36
Nodes (7): devDependencies, autoprefixer@^10.4.23, postcss@^8.5.6, tailwindcss@^4.1.18, tailwindcss, autoprefixer, postcss

### Community 42 - "is_explicit_adult_content"
Cohesion: 0.16
Nodes (3): Command, is_explicit_adult_content(), ContentSafetyFilterTests

### Community 44 - "GuestSecurityHMACAndVerificationTests"
Cohesion: 0.13
Nodes (3): get_recovery_hmac_key(), GuestSecurityDeploymentSettingsTests, GuestSecurityHMACAndVerificationTests

### Community 46 - "record-video-1.cjs"
Cohesion: 0.13
Nodes (16): { chromium }, clickCenter(), createMobileContext(), { execSync }, finalizeVideo(), fs, path, ProductionLogger (+8 more)

### Community 47 - "InteractionLog"
Cohesion: 0.04
Nodes (45): InteractionLog, Meta, MovieKeyword, MovieTag, UserIdentityLink, LinkType, Meta, UserMovieExposure (+37 more)

### Community 52 - "Pre1990ReleasePeriodFilterTests"
Cohesion: 0.04
Nodes (3): ClassicVaultEraFilterTests, Pre1990ReleasePeriodFilterTests, SwipeFailureRecoveryAndEdgeCaseTests

### Community 53 - "merge_guest_activity"
Cohesion: 0.14
Nodes (5): merge_guest_activity(), normalize_pair(), GuestMergeServiceTests, patched_select_for_update(), GuestViewsTests

### Community 54 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 56 - "2xx — Successful Responses"
Cohesion: 0.20
Nodes (10): 3. Complete HTTP Status Code Guide, 3xx — Redirection & Caching, 5xx — Server-Side & Upstream Errors, HTTP 301 Moved Permanently, HTTP 302 Found / Temporary Redirect, HTTP 304 Not Modified, HTTP 500 Internal Server Error, HTTP 502 Bad Gateway (+2 more)

### Community 57 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 60 - "test_recommendation_evaluation.py"
Cohesion: 0.07
Nodes (9): compute_cohort_divergence(), compute_negative_response_rate(), compute_preference_alignment(), compute_shelf_diversity(), compute_unexposed_discovery_ratio(), _extract_movie_id(), _extract_movie_tokens(), RecommendationEvaluationService (+1 more)

### Community 61 - "django_conf"
Cohesion: 0.06
Nodes (19): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+11 more)

### Community 65 - ".compile_manifest"
Cohesion: 0.06
Nodes (4): _hydrate_participant_feedback(), BoutiqueManifestCompilationTests, NormalManifestCompilationTests, ShortageRedistributionAndFloorTests

### Community 67 - "Session"
Cohesion: 0.08
Nodes (18): CollaborativeAgreement, Session, SessionStats, SessionSerializer, Meta, ConflictingResponseError, DeckAdvancementService, DeckStateError (+10 more)

### Community 69 - "tmdb_changes.py"
Cohesion: 0.05
Nodes (8): Command, TmdbChangesCheckpoint, Meta, poll_tmdb_changes(), TmdbChangesService, PostgreSQLQueueConcurrencyTests, PollTmdbChangesCommandTests, TmdbChangesServiceTests

### Community 70 - "api.ts"
Cohesion: 0.11
Nodes (25): AuthRecoveryPrompt(), AuthRecoveryPromptProps, ProvisionContinuationScreen(), ProvisionContinuationScreenProps, buildDeduplicationKey(), clearInFlightRequests(), getBaseUrl, getInFlightRequestCount() (+17 more)

### Community 72 - "tmdb_ingestion.py"
Cohesion: 0.12
Nodes (10): is_catalog_ingestion_enabled(), Command, build_discovery_slices(), _discover_with_backoff(), DiscoverySlice, handle_catalog_slice_ingestion(), ingest_slice(), run_ingestion_batch() (+2 more)

### Community 73 - "TMDBTimeoutError"
Cohesion: 0.07
Nodes (10): MovieStreamingAvailability, Meta, get_movie_watch_providers(), get_or_create_movie_from_tmdb(), TMDBAPIError, TMDBServiceError, TMDBTimeoutError, Phase6BatchCRecentSessionsAndStreamingTests (+2 more)

### Community 74 - "TMDBRateLimiterInMemoryTests"
Cohesion: 0.08
Nodes (3): parse_retry_after(), reset_rate_limiter(), TMDBRateLimiterInMemoryTests

### Community 79 - "9. Practical Troubleshooting Playbook"
Cohesion: 0.12
Nodes (17): 10. `502 Bad Gateway`, 11. `503 Service Unavailable`, 12. `504 Gateway Timeout`, 13. `ConnectionResetError(54, 'Connection reset by peer')`, 14. `ECONNREFUSED 127.0.0.1:8000`, 15. `AbortError: The operation was aborted`, 16. `CatalogueJob status = failed_permanent`, 1. `200 55` (+9 more)

### Community 80 - "record-video-2-revised.cjs"
Cohesion: 0.13
Nodes (9): { chromium }, createCleanContext(), { execSync }, fs, LOG_DIR, Logger, OUT_DIR, path (+1 more)

### Community 82 - "set_redis_client"
Cohesion: 0.12
Nodes (3): set_redis_client(), TMDBRateLimiterProductionFailClosedTests, TMDBRateLimiterRedisLuaMockTests

### Community 86 - "get_tmdb_session"
Cohesion: 0.13
Nodes (5): _create_tmdb_session(), get_tmdb_session(), reset_tmdb_session(), Phase6BatchCTMDBReliabilityTests, worker()

### Community 88 - "handle_catalogue_classification"
Cohesion: 0.11
Nodes (6): acquire_tmdb_token(), handle_catalogue_classification(), handle_catalogue_enrichment(), is_synthetic_movie(), record_tmdb_429(), _tmdb_api_get()

### Community 89 - "evaluate_eligibility_predicates"
Cohesion: 0.06
Nodes (7): validate_movie_language(), MovieQuerySet, evaluate_eligibility_predicates(), EligibilityPredicatesOptionBTests, LanguageValidationTests, MovieEligibilityModelAndSignalTests, MovieQuerySetRestrictionTests

### Community 90 - "Video2Friends.tsx"
Cohesion: 0.19
Nodes (21): ChatMsg, MESSAGES, Reel1WhatsAppChat(), RemotionRoot(), BackgroundLayer(), BrandClose(), EASE_OUT, EditorialText() (+13 more)

### Community 91 - "tests.py"
Cohesion: 0.03
Nodes (14): AuthenticationThrottlingTests, ConcurrencyAndAtomicityTests, DiscoverTests, EmailVerificationTests, GenreIntegrationTests, LocalNetworkConfigurationTests, PaginationAndResourceLimitTests, RecentSessionsTests (+6 more)

### Community 92 - "generate-carousel.mjs"
Cohesion: 0.15
Nodes (10): baseHtml(), chromeCandidates, { chromium }, config, escapeHtml(), lastNum, outDir, pages (+2 more)

### Community 93 - "SecretRedactionFilter"
Cohesion: 0.07
Nodes (7): CorrelationIdFilter, SecretRedactionFilter, SecretRedactionFormatter, CorrelationIdConcurrencyTests, async_view(), __init__(), SecretRedactionLoggerTests

### Community 95 - "ProposalExecutionWorker"
Cohesion: 0.15
Nodes (3): Command, ProposalExecutionWorker, ProposalOutboxProcessBatchView

### Community 97 - "_assert_safe_local_database"
Cohesion: 0.21
Nodes (5): _assert_safe_local_database(), _resolve_canonical_db_path(), SafetyGuardDebugFalseTest, SafetyGuardEngineTest, SafetyGuardPathTest

### Community 98 - "SemanticEmbeddingService"
Cohesion: 0.08
Nodes (9): Command, build_movie_embedding_text(), compute_source_hash(), _configured_api_key(), EmbeddingAPIError, EmbeddingConfigurationError, GeminiEmbeddingClient, SemanticEmbeddingService (+1 more)

### Community 100 - "compute_recovery_lookup_digest"
Cohesion: 0.11
Nodes (7): compute_recovery_lookup_digest(), dummy_verify_recovery_code(), generate_recovery_code(), hash_recovery_code(), verify_recovery_code(), GuestProvisionView, _safe_analytics_id()

### Community 101 - "views.py"
Cohesion: 0.03
Nodes (28): MatchReaction, Meta, MovieExposure, MovieTagRelation, Meta, StandardResultsSetPagination, SwipeHistoryPagination, RegisterSerializer (+20 more)

### Community 102 - "reap_abandoned_guests"
Cohesion: 0.27
Nodes (4): is_taste_profile_customized(), reap_abandoned_guests(), AbandonedGuestReaperTests, FrictionlessOnboardingBaseTestCase

### Community 103 - "canonicalize_recovery_code"
Cohesion: 0.09
Nodes (3): calculate_entropy_bits(), canonicalize_recovery_code(), GuestSecurityCryptoTests

### Community 106 - "SessionExpandConstraintsView"
Cohesion: 0.15
Nodes (10): ProposalError, ProposalExpiredError, ProposalInvalidStateError, ProposalNotFoundError, ProposalPermissionDeniedError, ProposalSupersededError, ProposalApproveView, ProposalDecideView (+2 more)

### Community 108 - "models.py"
Cohesion: 0.05
Nodes (27): Command, ConstraintExpansionProposal, Meta, Genre, GuestProfile, Meta, MovieManager, ProposalOutboxMessage (+19 more)

### Community 113 - "test_observability_and_security.py"
Cohesion: 0.06
Nodes (12): get_correlation_id(), reset_correlation_id(), set_correlation_id(), CorrelationIdMiddleware, get_user_from_token_key(), TokenAuthMiddleware, TokenAuthMiddlewareStack(), run_all() (+4 more)

### Community 116 - "core/urls.py"
Cohesion: 0.03
Nodes (32): AnalyticsKFactorSummaryView, DeckCardDeliveryView, DeckSwipeUndoView, DeleteAccountView, GenreListView, GuestConvertView, GuestRecoverView, GuestRecoveryAckView (+24 more)

### Community 117 - "attribute_session_join"
Cohesion: 0.17
Nodes (6): AnalyticsIdentity, attribute_session_join(), create_session_invitation(), generate_opaque_invite_id(), get_or_create_analytics_id(), normalize_channel()

### Community 118 - "get_or_create_room_ref"
Cohesion: 0.16
Nodes (5): RoomAnalyticsRef, get_or_create_room_ref(), generate_session_code(), _is_analytics_opted_out(), _safe_room_ref()

### Community 120 - "os"
Cohesion: 0.05
Nodes (8): _ensure_admin_account(), BrevoHTTPBackend, ResendHTTPBackend, scrub_sentry_event(), scrub_value(), SentryScrubberTests, main(), start.sh script

### Community 121 - "Brag Plan: Flick (Vertical Launch Edition)"
Cohesion: 0.14
Nodes (13): Audio direction, Brag Plan: Flick (Vertical Launch Edition), Duration: 19s, Format: vertical — 1080x1920 (30fps), Hook (first 2-3 seconds), Key moments (the middle), Outro / punchline, Share copy (draft) (+5 more)

### Community 123 - "ConstraintExpansionProposalSerializer"
Cohesion: 0.19
Nodes (3): ConstraintExpansionProposalSerializer, Meta, ProposalListCreateView

### Community 126 - "cosine_similarity"
Cohesion: 0.27
Nodes (5): compute_weighted_centroid(), cosine_similarity(), is_valid_vector(), l2_normalize(), SemanticVectorMathTests

### Community 129 - "AccountAcquisition"
Cohesion: 0.20
Nodes (4): AccountAcquisition, record_first_touch_acquisition(), sanitize_attribution_value(), AnalyticsAcquisitionView

### Community 131 - "SessionInvitation"
Cohesion: 0.22
Nodes (4): SessionInvitation, Meta, record_invitation_opened(), AnalyticsInviteOpenView

### Community 133 - "HomePage.tsx"
Cohesion: 0.05
Nodes (60): AmbientCardBackdrop(), AmbientCardBackdropProps, AmbientPosterBackdrop(), AmbientPosterBackdropProps, CinemaAdmissionTicket(), CinemaAdmissionTicketProps, CinemaSalonPass(), CinemaSalonPassProps (+52 more)

### Community 134 - "StreamingFilterAuditTests"
Cohesion: 0.05
Nodes (7): Command, Command, StreamingProvider, _link_streaming_availability(), resolve_streaming_provider_ids(), StreamingFilterAuditTests, DiscoverView

### Community 136 - "record-clips.cjs"
Cohesion: 0.32
Nodes (12): { chromium }, clickCenter(), CLIPS_DIR, fs, newRecordedContext(), path, provisionGuest(), recordVideo1() (+4 more)

### Community 137 - "flick-frontend/package.json"
Cohesion: 0.07
Nodes (40): devDependencies, eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, jsdom@^30.1.3, tailwindcss@^4.1.18 (+32 more)

### Community 138 - ".schedule_taste_sync"
Cohesion: 0.13
Nodes (5): SwipeSerializer, Meta, _run(), _safe_analytics_callback(), WatchlistDetailView

### Community 141 - "GuestProvisioningIdempotency"
Cohesion: 0.29
Nodes (3): GuestProvisioningIdempotency, Meta, GuestProvisioningIdempotencyTests

### Community 142 - "admin.py"
Cohesion: 0.20
Nodes (11): CustomUserAdmin, GenreAdmin, MatchAdmin, MovieAdmin, MovieStreamingAvailabilityAdmin, SessionAdmin, SessionStatsAdmin, StreamingProviderAdmin (+3 more)

### Community 143 - "Batch5PersonalizationEvaluationTests"
Cohesion: 0.04
Nodes (4): _movie_get(), _movie_getitem(), _pluralize_genre(), Batch5PersonalizationEvaluationTests

### Community 144 - "CorrectSyntheticM1RecordsTest"
Cohesion: 0.18
Nodes (3): _resolve_staff_user(), CorrectSyntheticM1RecordsTest, _guard_pass()

### Community 145 - "PasswordResetSecurityTests"
Cohesion: 0.07
Nodes (3): EmailOrUsernameModelBackend, AuthenticationLoggingSecurityTests, PasswordResetSecurityTests

### Community 146 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, canvas-confetti@^1.9.4, framer-motion@^12.31.0, lucide-react@^0.577.0, material-symbols@^0.40.2, posthog-js@^1.319.0, qrcode@^1.5.4, react@^19.2.0 (+8 more)

### Community 147 - "2xx — Successful Responses"
Cohesion: 0.40
Nodes (5): 2xx — Successful Responses, HTTP 200 OK, HTTP 201 Created, HTTP 202 Accepted, HTTP 204 No Content

### Community 151 - "MovieSerializer"
Cohesion: 0.06
Nodes (10): MovieSerializer, Meta, MovieDetailMetadataTests, MovieCreateView, MovieDetailView, MovieUpdateView, CompleteCatalogueView, CuratorsSelectionView (+2 more)

### Community 155 - "5. Deep Dive: HTTP 304 Not Modified & Caching"
Cohesion: 0.40
Nodes (5): 5. Deep Dive: HTTP 304 Not Modified & Caching, Conditional Requests (ETag & Last-Modified), How Browser Caching Works, How Caching Is Implemented in Flick, When 304 Is Healthy vs When It Is a Problem

### Community 160 - "batch_sync_prelaunch.py"
Cohesion: 0.22
Nodes (3): Command, _make_session(), _tmdb_get()

### Community 163 - "GuestProvisioningAPITests"
Cohesion: 0.05
Nodes (5): ExistingRegisteredUserCompatibilityTests, GuestProvisioningAPITests, GuestRecoveryAPITests, GuestThrottlingTests, RecoveryHandoffReliabilityTests

### Community 167 - "4xx — Client-Side Errors"
Cohesion: 0.17
Nodes (12): 4xx — Client-Side Errors, HTTP 400 Bad Request, HTTP 401 Unauthorized, HTTP 403 Forbidden, HTTP 404 Not Found, HTTP 405 Method Not Allowed, HTTP 408 Request Timeout, HTTP 409 Conflict (+4 more)

### Community 178 - "Flick — HTTP Status Codes, Server Logs & Error-Handling Reference"
Cohesion: 0.20
Nodes (9): 10. Glossary of Key Technical Terms, 1. Quick-Reference Cheat Sheet, 2. What Are HTTP Status Codes?, 8. Frontend & Build-Related Numbers, At a Glance: What Do These Numbers Mean?, Flick — HTTP Status Codes, Server Logs & Error-Handling Reference, Port Numbers, Table of Contents (+1 more)

### Community 180 - "verify-batch-b-browser.js"
Cohesion: 0.21
Nodes (5): puppeteer-core@^25.16.0, SCREENSHOT_DIR, SCREENSHOT_DIR, SCREENSHOT_DIR, puppeteer-core

### Community 181 - "6. Flick-Specific Error Handling Architecture"
Cohesion: 0.40
Nodes (5): 1. Custom Exception Handler (`backend/backend/exceptions.py`), 2. Secret Redaction Filter (`core/logging.py`), 3. Request Correlation ID Middleware (`core/middleware.py`), 6. Flick-Specific Error Handling Architecture, Backend Error Handling (DRF, Exceptions & Middleware)

### Community 184 - "retrieval.py"
Cohesion: 0.04
Nodes (23): SessionOccasionState, calculate_questionnaire_similarity(), calculate_screening_affinity(), calculate_session_statistics(), calculate_taste_compatibility(), normalize_user_preferences(), ActiveManifestImmutableError, HamiltonManifestAllocator (+15 more)

### Community 185 - "7. Background Queue & Worker Numbers"
Cohesion: 0.40
Nodes (5): 7. Background Queue & Worker Numbers, Queue Priorities & Fair Scheduling Quotas, Retry Limits, Exponential Backoff & Quarantine, TMDB Dual-Bucket Rate Limiter Constants, Worker Leases, Fencing Tokens & Heartbeats

### Community 186 - "sunday-metrics.mjs"
Cohesion: 0.40
Nodes (3): days, host, queries

### Community 193 - "Movie"
Cohesion: 0.09
Nodes (9): Command, Movie, SemanticMoodVector, movie_genres_changed_handler(), recalculate_movie_eligibility(), register_eligibility_signals(), _invalidate_mood_cache_signal(), register_embedding_signals() (+1 more)

### Community 195 - "SwipeUndoView"
Cohesion: 0.08
Nodes (7): Command, HistoricalReconciliationService, map_swipe_reaction(), reconcile_historical_interactions(), HistoricalReconciliationServiceTests, SwipeUndoViewInverseParityTests, Task 3: Historical Interaction Reconciliation Service & Command

### Community 197 - "Match"
Cohesion: 0.08
Nodes (6): Match, Meta, SwipeUndoTests, compute_session_statistics(), serialize_session_matches(), SessionEndView

### Community 204 - "4. Deciphering Server Logs & Trailing Numbers"
Cohesion: 0.29
Nodes (7): 4. Deciphering Server Logs & Trailing Numbers, Anatomy of a Django/Daphne Access Log, What Do the Trailing Numbers Mean? (The 55 vs 1989 Mystery), Why does `/api/curators-selection/` show `200 1989`?, Why does `/api/users/profile/` show `200 55`?, Why does `GET /api/movies/` show `304 -` or `304 0`?, WSGI vs ASGI Logging Differences

### Community 211 - "InMemoryTokenBucket"
Cohesion: 0.15
Nodes (5): InMemoryTokenBucket, 1. The Movie Database (TMDB), 2. Redis, 3. PostgreSQL & SQLite, External Service Failure Modes (TMDB, Redis, Postgres)

### Community 213 - ".record_swipe_response"
Cohesion: 0.03
Nodes (5): submit_duplicate(), submit_guest(), submit_host(), submit_swipe(), SuperLikeReactionMatrixIntegrationTests

### Community 226 - "Hyperframes Composition Brief: Flick (Vertical)"
Cohesion: 0.33
Nodes (5): Creative Direction, Hyperframes Composition Brief: Flick (Vertical), Objective, Output, Source Material

## Knowledge Gaps
- **90 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Movie` connect `Movie` to `._query_local_candidates`, `_ingest_tmdb_results`, `_make_movie`, `ProposalExecutionWorker`, `StreamingFilterAuditTests`, `HardConstraints`, `FunctionalAndMobileAuditVerificationTests`, `FrictionlessOnboardingConcurrencyTests`, `admin.py`, `Batch5PersonalizationEvaluationTests`, `handle_catalogue_classification`, `CorrectSyntheticM1RecordsTest`, `DoubleFeatureService`, `run_staleness_sweep`, `_validate_candidate`, `transition_movie_classification`, `MovieSerializer`, `IntelligenceModelsTestCase`, `SessionLifecycleAndQuestionnaireRecoveryTests`, `SoloQuickPickService`, `CatalogueFuzzySearchTests`, `tmdb.py`, `CatalogueJob`, `SuperLikePersistenceAndAttributionTests`, `CoreUserExperienceRepairTests`, `batch_sync_prelaunch.py`, `MotionAndSessionRegressionAuditTests`, `CandidateRetrievalAndEligibilityTests`, `UserPreferenceData`, `Phase6BatchBBackendTests`, `DeckStateAPITests`, `AuthenticationAndPermissionTests`, `is_explicit_adult_content`, `.handle`, `ScreeningSessionResultsAndStatsPersistenceTests`, `LimitValidationTest`, `InteractionLog`, `Batch3WorkerIntegrationTests`, `Pre1990ReleasePeriodFilterTests`, `merge_guest_activity`, `retrieval.py`, `test_recommendation_evaluation.py`, `.get_deck`, `.compile_manifest`, `Session`, `SwipeUndoView`, `tmdb_changes.py`, `DatabaseConcurrencyAndSwipeReliabilityTests`, `Match`, `tmdb_ingestion.py`, `TMDBTimeoutError`, `Phase1EndToEndScenarioTestCase`, `MatchListFilteringSecurityTests`, `PrivacySafeInviteAttributionTests`, `TestIndianLanguageDiscovery`, `.record_swipe_response`, `.compute_bayesian_quality`, `handle_catalogue_classification`, `evaluate_eligibility_predicates`, `tests.py`, `SemanticEmbeddingService`, `Stage3EndToEndProductValidationTests`, `views.py`, `reap_abandoned_guests`, `SessionHistoryTests`, `ArchiveShelvesService`, `models.py`, `SwipeAndMatchingTests`, `SoloQuickPickRetrievalAndMoodTests`, `DynamicMovieCatalogueTests`, `core/urls.py`, `InteractionLogProcessingStatusTests`, `SoloQuickPickViewTests`, `.handle`?**
  _High betweenness centrality (0.267) - this node is a cross-community bridge._
- **Are the 157 inferred relationships involving `Movie` (e.g. with `Command` and `Command`) actually correct?**
  _`Movie` has 157 INFERRED edges - model-reasoned connections that need verification._
- **Should `motion.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.033585711512327705 - nodes in this community are weakly interconnected._
- **Why does `6. Flick-Specific Error Handling Architecture` connect `6. Flick-Specific Error Handling Architecture` to `apiRequest`, `Flick — HTTP Status Codes, Server Logs & Error-Handling Reference`, `InMemoryTokenBucket`?**
  _High betweenness centrality (0.260) - this node is a cross-community bridge._
- **Are the 97 inferred relationships involving `Session` (e.g. with `MatchConsumer` and `SessionDetailSerializer`) actually correct?**
  _`Session` has 97 INFERRED edges - model-reasoned connections that need verification._
- **Should `trackEvent` be split into smaller, more focused modules?**
  _Cohesion score 0.062434691745036575 - nodes in this community are weakly interconnected._
- **Why does `Frontend Error Handling (`api.ts` & React)` connect `apiRequest` to `6. Flick-Specific Error Handling Architecture`?**
  _High betweenness centrality (0.259) - this node is a cross-community bridge._