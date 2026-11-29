# Graph Report - flick-app  (2026-11-30)

## Corpus Check
- 319 files · ~460,337 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 7, .example 2, .css 2)

## Summary
- 5013 nodes · 12155 edges · 233 communities (94 shown, 139 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 1341 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `52500557`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- HomePage.tsx
- SessionDetailSerializer
- trackEvent
- TestIngestionAndProvenance
- _make_movie
- ProposalExecutionWorker
- GuestConversionValidationAndRejectionTests
- WebSocketAuthenticationAndAuthorizationTests
- HardConstraints
- vitest
- DiscoverPage.tsx
- ThemeContext.tsx
- EndpointAndAdminHardeningTests
- router.tsx
- run_staleness_sweep
- tutorialSystem.test.tsx
- throttling.py
- views_invite.py
- DoubleFeatureService
- compilerOptions
- ConstraintExhaustionNoticeModal.tsx
- transition_movie_classification
- WebSocketRevocationTests
- CatalogueJob
- apiRequest
- SessionLifecycleAndQuestionnaireRecoveryTests
- permissions.py
- CatalogueFuzzySearchTests
- tmdb.py
- test_catalogue_eligibility.py
- compilerOptions
- trackEvent
- MatchConsumer
- ProfilePage.tsx
- manifest.json
- HardConstraintFilter
- UserPreferenceData
- Phase6BatchBBackendTests
- Phase1EndToEndScenarioTestCase
- backend/package.json
- AuthenticationAndPermissionTests
- .create_guest
- calculate_questionnaire_similarity
- GuestSecurityHMACAndVerificationTests
- ScreeningSessionResultsAndStatsPersistenceTests
- .poll
- InteractionLog
- .link_guest_to_user
- recalculate_movie_eligibility
- DeckStateFunctionalTests
- test_batch5_personalization.py
- SoloQuickPickRetrievalAndMoodTests
- merge_guest_activity
- scripts
- UniversalLocalNetworkDevConfigurationTests
- 2xx — Successful Responses
- React + TypeScript + Vite
- vercel.json
- TestIndianLanguageDiscovery
- ProposalAPITestCase
- test_observability_and_security.py
- SwipeAndMatchingTests
- sw.js
- SoloQuickPickService
- BoutiqueManifestCompilationTests
- tsconfig.json
- reap_abandoned_guests
- GuestActivityTrackingTests
- patch
- DeckStateError
- .recompute_user_taste_profile
- enrichment_handlers.py
- TMDBAPIError
- GuestProvisioningIdempotency
- 9. Practical Troubleshooting Playbook
- compute_recovery_lookup_digest
- DeckStateAPITests
- FunctionalAndMobileAuditVerificationTests
- MatchListFilteringSecurityTests
- PrivacySafeInviteAttributionTests
- TestIndianLanguageDiscovery
- get_tmdb_session
- settings.py
- evaluate_eligibility_predicates
- GuestProvisioningAPITests
- TestCase
- AffinityEvaluationTests
- GuestProfileModelTests
- ClassicVaultEraFilterTests
- AuthenticationThrottlingTests
- AdminCommandSecurityTests
- _assert_safe_local_database
- SemanticEmbeddingService
- GuestRecoveryAPITests
- views.py
- os
- canonicalize_recovery_code
- SessionHistoryTests
- ArchiveShelvesService
- DeleteAccountEndpointTests
- SessionJoiningTests
- django_db
- GuestRecoveryConcurrencyTests
- .schedule_taste_sync
- SettingsSecurityTests
- SoundSynthesizer
- MovieQuerySetRestrictionTests
- DynamicMovieCatalogueTests
- UserIdentityLinkModelTests
- core/urls.py
- SessionEndView
- GuestRecoveryAPITests
- mail_backends.py
- TmdbChangesService
- .enqueue
- eslint.config.js
- diagnose_lan_connectivity.sh
- SoloQuickPickViewTests
- RecentSessionsTests
- .handle
- ProposalExecutionWorker
- 6. Flick-Specific Error Handling Architecture
- SessionCodeCollisionTests
- MatchReactionView
- .reconcile
- SessionPage.tsx
- StreamingFilterAuditTests
- .get_recommendations
- CandidateRetrievalAndEligibilityTests
- devDependencies
- Command
- Pre1990ReleasePeriodFilterTests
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
- PaginationAndResourceLimitTests
- SessionCreateView
- CoreUserExperienceRepairTests
- batch_sync_prelaunch.py
- GuestConversionConcurrencyTests
- DiscoverTests
- TasteEngineTemporalAndCreditsTests
- TokenAuthMiddleware
- vite.config.ts
- SwipeUndoViewInverseParityTests
- 4xx — Client-Side Errors
- QueueLifecycleAndProvenanceCorrectionTest
- IndianCatalogueCoverageReport
- CatalogueQueueError
- .handle
- TransientReplenishmentError
- LimitValidationTest
- handle_recompute_taste_profile
- vercel.json
- Flick — HTTP Status Codes, Server Logs & Error-Handling Reference
- Command
- verify-batch-b-browser.js
- LocalizedGenreRetrievalTests
- WatchlistTests
- SessionQueryOptimizationTests
- Session
- Command
- 2xx — Successful Responses
- RecommendationDiscoveryTests
- 5. Deep Dive: HTTP 304 Not Modified & Caching
- GuestActivityMiddleware
- .test_concurrent_duplicate_submissions_by_single_user
- .test_concurrent_duplicate_submissions_race_condition
- 7. Background Queue & Worker Numbers
- Implementation Plan: Batch 4 — Historical Interaction Reconciliation and Identity Linking
- Movie
- .test_concurrent_host_and_guest_submissions_resolve_atomically
- SessionResetPreferencesView
- Batch 4: Historical Interaction Reconciliation & Identity Linking — Task List
- MockWebSocket
- 4. Deciphering Server Logs & Trailing Numbers
- invite.js
- MockWebSocket
- MockWebSocket
- MovieManager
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

## Communities (233 total, 139 thin omitted)

### Community 0 - "HomePage.tsx"
Cohesion: 0.06
Nodes (59): AmbientCardBackdrop(), AmbientCardBackdropProps, AmbientPosterBackdrop(), AmbientPosterBackdropProps, CinemaAdmissionTicket(), CinemaAdmissionTicketProps, CinemaSalonPass(), CinemaSalonPassProps (+51 more)

### Community 2 - "trackEvent"
Cohesion: 0.06
Nodes (74): App(), AppRouter(), RouteLoadingFallback(), AnimatedFlickLogo(), AnimatedFlickLogoProps, AuthRecoveryPrompt(), AuthRecoveryPromptProps, CinematicLoader() (+66 more)

### Community 3 - "TestIngestionAndProvenance"
Cohesion: 0.06
Nodes (3): _ingest_tmdb_results(), TestIngestionAndProvenance, TestReliabilityAndRetrieval

### Community 4 - "_make_movie"
Cohesion: 0.12
Nodes (5): DryRunImmutabilityTest, _guard_pass(), _make_movie(), _mock_tmdb_response(), TMDBVerificationPipelineTest

### Community 5 - "ProposalExecutionWorker"
Cohesion: 0.07
Nodes (8): Command, ProposalOutboxMessage, Meta, ProposalOutboxMessageSerializer, Meta, ProposalExecutionWorker, ProposalLifecycleAndIdempotencyTestCase, ProposalOutboxWorkerTestCase

### Community 6 - "GuestConversionValidationAndRejectionTests"
Cohesion: 0.07
Nodes (3): GuestConversionRecoverySecurityTests, GuestConversionSuccessTests, GuestConversionValidationAndRejectionTests

### Community 8 - "HardConstraints"
Cohesion: 0.09
Nodes (4): CandidatePool, HardConstraints, ManifestPrioritizationTests, ManifestLearnedFeedbackIntegrationTests

### Community 9 - "vitest"
Cohesion: 0.04
Nodes (40): ErrorBoundary, Props, State, SessionPage(), mockApiRequest, sampleItems, mockApiRequest, mockApiRequest (+32 more)

### Community 10 - "DiscoverPage.tsx"
Cohesion: 0.04
Nodes (66): CuratorsDoubleFeatureProps, FilmCardProps, SharedElement(), DeckCardSkeleton(), MatchItemSkeleton(), MovieCardSkeleton(), ShelfSkeleton(), Skeleton() (+58 more)

### Community 11 - "ThemeContext.tsx"
Cohesion: 0.14
Nodes (17): Provider, ProviderLogo(), StreamingApiResponse, streamingCache, StreamingData, StreamingOptions(), FLICK_LOGOS, getSavedTheme() (+9 more)

### Community 12 - "EndpointAndAdminHardeningTests"
Cohesion: 0.10
Nodes (6): EndpointAndAdminHardeningTests, PasswordResetRateThrottle, PasswordResetConfirmView, PasswordResetRequestView, SendVerificationEmailView, VerifyEmailConfirmView

### Community 13 - "router.tsx"
Cohesion: 0.14
Nodes (26): AccountSettingsPage, AnimatedRoutes(), AutoJoin, CreateSessionPage, DiscoverPage, EntryPage, ForgotPasswordPage, GuestConvertPage (+18 more)

### Community 14 - "run_staleness_sweep"
Cohesion: 0.07
Nodes (6): Command, StalenessSweepCheckpoint, Meta, run_staleness_sweep(), StalenessSweepService, StalenessSweepTests

### Community 15 - "tutorialSystem.test.tsx"
Cohesion: 0.05
Nodes (57): dependencies, canvas-confetti@^1.9.4, framer-motion@^12.31.0, material-symbols@^0.40.2, posthog-js@^1.319.0, qrcode@^1.5.4, react@^19.2.0, react-dom@^19.2.0 (+49 more)

### Community 16 - "throttling.py"
Cohesion: 0.12
Nodes (7): AuthRateThrottle, GuestProvisionThrottle, GuestRecoverThrottle, GuestRecoveryKeyThrottle, GuestRecoveryKeyView, LoginView, RegisterView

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
Cohesion: 0.07
Nodes (4): transition_movie_classification(), update_movie_metadata(), _validate_field_provenance_updates(), MovieMutationsTestCase

### Community 22 - "WebSocketRevocationTests"
Cohesion: 0.08
Nodes (8): broadcast_credential_revocation(), WebSocketRevocationTests, run(), run(), run(), run(), run(), run()

### Community 23 - "CatalogueJob"
Cohesion: 0.04
Nodes (15): Command, IntelligenceWorkerProcess, _beat(), register_handler(), reset_handlers(), CatalogueJob, JobType, Meta (+7 more)

### Community 24 - "apiRequest"
Cohesion: 0.06
Nodes (62): 1. The `ApiError` Class, 2. Automatic Error Message Extraction, 3. Automatic Session Expiration Handling (401 Interceptor), 4. Empty States vs. Actual Errors, Frontend Error Handling (`api.ts` & React), AuthShell(), generateUsernameSuggestions(), getPasswordStrength() (+54 more)

### Community 26 - "permissions.py"
Cohesion: 0.15
Nodes (4): configure_sqlite_pragmas(), CoreConfig, CoreConfig, IsOwner

### Community 27 - "CatalogueFuzzySearchTests"
Cohesion: 0.06
Nodes (13): apply_local_catalogue_search(), _build_anchor_queries(), collapse_whitespace(), damerau_levenshtein_distance(), _extract_credit_names(), _fetch_bounded_title_candidates(), _fetch_credit_match_ids(), _has_pg_trgm() (+5 more)

### Community 28 - "tmdb.py"
Cohesion: 0.06
Nodes (33): Command, filter_tmdb_results(), is_explicit_tmdb_item(), discover_movies(), _fetch(), format_tmdb_movie(), _generate_person_query_variants(), get_enhanced_movie_details() (+25 more)

### Community 29 - "test_catalogue_eligibility.py"
Cohesion: 0.15
Nodes (3): validate_movie_language(), LanguageValidationTests, MovieEligibilityModelAndSignalTests

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, moduleResolution, noEmit (+11 more)

### Community 31 - "trackEvent"
Cohesion: 0.09
Nodes (35): trackEvent(), getWsBaseUrl(), getWsUrl(), prefersReducedMotion(), SPRING, OptionIcon(), PreferencesPage(), buildPreferences() (+27 more)

### Community 33 - "ProfilePage.tsx"
Cohesion: 0.08
Nodes (48): BottomNav(), BottomNavProps, NavTab, CinemaHeader(), CinemaHeaderProps, inferNavTab(), clearAttributionStorage(), isGuest() (+40 more)

### Community 34 - "manifest.json"
Cohesion: 0.12
Nodes (15): background_color, categories, description, display, icons, lang, name, orientation (+7 more)

### Community 36 - "UserPreferenceData"
Cohesion: 0.02
Nodes (20): CollaborativeDeckScorer, InsufficientCandidatesError, ManifestCompilerService, _hydrate_participant_feedback(), ScoredCandidate, compute_learned_feedback_from_logs(), normalize_candidate_metadata(), rank_candidates_for_user() (+12 more)

### Community 40 - "backend/package.json"
Cohesion: 0.36
Nodes (7): devDependencies, autoprefixer@^10.4.23, postcss@^8.5.6, tailwindcss@^4.1.18, tailwindcss, autoprefixer, postcss

### Community 42 - ".create_guest"
Cohesion: 0.14
Nodes (5): worker(), worker(), worker(), merge_worker(), thread_b()

### Community 47 - "InteractionLog"
Cohesion: 0.03
Nodes (56): GuestProfile, Meta, InteractionLog, Meta, MovieKeyword, MovieTag, SemanticMoodVector, UserIdentityLink (+48 more)

### Community 48 - ".link_guest_to_user"
Cohesion: 0.12
Nodes (4): DuplicateIdentityLinkError, IdentityLinkingServiceTests, Checkpoint 2: Reconciliation & Identity Complete, Phase 2: Reconciliation & Identity

### Community 49 - "recalculate_movie_eligibility"
Cohesion: 0.09
Nodes (7): Command, movie_genres_changed_handler(), recalculate_movie_eligibility(), register_eligibility_signals(), is_explicit_adult_content(), get_or_create_movie_from_tmdb(), ContentSafetyFilterTests

### Community 51 - "test_batch5_personalization.py"
Cohesion: 0.05
Nodes (12): LinkType, compute_cohort_divergence(), compute_negative_response_rate(), compute_preference_alignment(), compute_shelf_diversity(), compute_unexposed_discovery_ratio(), _extract_movie_id(), _extract_movie_tokens() (+4 more)

### Community 53 - "merge_guest_activity"
Cohesion: 0.11
Nodes (7): merge_guest_activity(), normalize_pair(), FrictionlessOnboardingBaseTestCase, GuestMergeServiceTests, patched_select_for_update(), GuestProvisioningIdempotencyTests, GuestViewsTests

### Community 54 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 56 - "2xx — Successful Responses"
Cohesion: 0.20
Nodes (10): 3. Complete HTTP Status Code Guide, 3xx — Redirection & Caching, 5xx — Server-Side & Upstream Errors, HTTP 301 Moved Permanently, HTTP 302 Found / Temporary Redirect, HTTP 304 Not Modified, HTTP 500 Internal Server Error, HTTP 502 Bad Gateway (+2 more)

### Community 57 - "React + TypeScript + Vite"
Cohesion: 0.50
Nodes (3): Expanding the ESLint configuration, React Compiler, React + TypeScript + Vite

### Community 61 - "test_observability_and_security.py"
Cohesion: 0.04
Nodes (17): CorrelationIdFilter, get_correlation_id(), reset_correlation_id(), SecretRedactionFilter, SecretRedactionFormatter, set_correlation_id(), CorrelationIdMiddleware, redact_sensitive_params() (+9 more)

### Community 64 - "SoloQuickPickService"
Cohesion: 0.11
Nodes (3): _contains_cues(), SoloQuickPickFilters, SoloQuickPickService

### Community 67 - "reap_abandoned_guests"
Cohesion: 0.22
Nodes (5): SessionChemistry, Meta, is_taste_profile_customized(), reap_abandoned_guests(), AbandonedGuestReaperTests

### Community 70 - "DeckStateError"
Cohesion: 0.16
Nodes (7): DeckStateError, InvalidCardIndexError, OutOfOrderResponseError, StaleManifestError, ReplenishmentInProgressError, DeckCardDeliveryView, DeckSwipeResponseView

### Community 72 - "enrichment_handlers.py"
Cohesion: 0.03
Nodes (28): acquire_tmdb_token(), check_deterministic_identity(), handle_catalogue_classification(), handle_catalogue_enrichment(), is_synthetic_movie(), normalize_title(), record_tmdb_429(), _tmdb_api_get() (+20 more)

### Community 74 - "GuestProvisioningIdempotency"
Cohesion: 0.15
Nodes (6): GuestProvisioningIdempotency, Meta, MergeConflictError, MergeInputError, GuestMergeView, GuestRecoverView

### Community 79 - "9. Practical Troubleshooting Playbook"
Cohesion: 0.12
Nodes (17): 10. `502 Bad Gateway`, 11. `503 Service Unavailable`, 12. `504 Gateway Timeout`, 13. `ConnectionResetError(54, 'Connection reset by peer')`, 14. `ECONNREFUSED 127.0.0.1:8000`, 15. `AbortError: The operation was aborted`, 16. `CatalogueJob status = failed_permanent`, 1. `200 55` (+9 more)

### Community 80 - "compute_recovery_lookup_digest"
Cohesion: 0.09
Nodes (10): calculate_entropy_bits(), canonicalize_recovery_code(), compute_recovery_lookup_digest(), dummy_verify_recovery_code(), generate_recovery_code(), get_recovery_hmac_key(), hash_recovery_code(), verify_recovery_code() (+2 more)

### Community 84 - "PrivacySafeInviteAttributionTests"
Cohesion: 0.05
Nodes (21): AccountAcquisition, AnalyticsIdentity, RoomAnalyticsRef, SessionInvitation, Meta, SessionJoinAttribution, attribute_session_join(), compute_k_factor_metrics() (+13 more)

### Community 86 - "get_tmdb_session"
Cohesion: 0.08
Nodes (6): _create_tmdb_session(), get_tmdb_session(), reset_tmdb_session(), Phase6BatchCRecentSessionsAndStreamingTests, Phase6BatchCTMDBReliabilityTests, worker()

### Community 91 - "TestCase"
Cohesion: 0.09
Nodes (4): EmailVerificationTests, GenreIntegrationTests, LocalNetworkConfigurationTests, SessionLifecycleTests

### Community 97 - "_assert_safe_local_database"
Cohesion: 0.21
Nodes (5): _assert_safe_local_database(), _resolve_canonical_db_path(), SafetyGuardDebugFalseTest, SafetyGuardEngineTest, SafetyGuardPathTest

### Community 98 - "SemanticEmbeddingService"
Cohesion: 0.08
Nodes (8): Command, compute_source_hash(), _configured_api_key(), EmbeddingAPIError, EmbeddingConfigurationError, GeminiEmbeddingClient, SemanticEmbeddingService, GeminiClientAndBackfillTests

### Community 100 - "GuestRecoveryAPITests"
Cohesion: 0.08
Nodes (3): ExistingRegisteredUserCompatibilityTests, GuestRecoveryAPITests, RecoveryHandoffReliabilityTests

### Community 101 - "views.py"
Cohesion: 0.04
Nodes (21): MovieExposure, MovieTagRelation, Meta, StandardResultsSetPagination, SwipeHistoryPagination, RegisterSerializer, Meta, SwipeSerializer (+13 more)

### Community 108 - "django_db"
Cohesion: 0.02
Nodes (49): Migration, Migration, Migration, Migration, Migration, Migration, Migration, Migration (+41 more)

### Community 110 - ".schedule_taste_sync"
Cohesion: 0.15
Nodes (3): _post_merge_hooks(), _run(), SoloQuickPickFeedbackView

### Community 116 - "core/urls.py"
Cohesion: 0.04
Nodes (26): AnalyticsInviteOpenView, AnalyticsKFactorSummaryView, DeckSwipeUndoView, DeleteAccountView, GenreSyncTMDBView, GuestConvertView, GuestProvisionView, GuestRecoveryAckView (+18 more)

### Community 118 - "SessionEndView"
Cohesion: 0.20
Nodes (4): compute_session_statistics(), MatchListView, serialize_session_matches(), SessionEndView

### Community 122 - ".enqueue"
Cohesion: 0.05
Nodes (3): CatalogueQueueService, Batch2EnrichmentAndWorkerTests, CatalogueQueueUnitTests

### Community 123 - "eslint.config.js"
Cohesion: 0.15
Nodes (12): eslint@^9.39.1, @eslint/js@^9.39.1, eslint-plugin-react-hooks@^7.0.1, eslint-plugin-react-refresh@^0.4.24, globals@^16.5.0, typescript-eslint@^8.46.4, eslint, @eslint/js (+4 more)

### Community 128 - "ProposalExecutionWorker"
Cohesion: 0.06
Nodes (15): ConstraintExpansionProposal, Meta, ConstraintExpansionProposalSerializer, Meta, ProposalError, ProposalExpiredError, ProposalInvalidStateError, ProposalNotFoundError (+7 more)

### Community 129 - "6. Flick-Specific Error Handling Architecture"
Cohesion: 0.40
Nodes (5): 1. Custom Exception Handler (`backend/backend/exceptions.py`), 2. Secret Redaction Filter (`core/logging.py`), 3. Request Correlation ID Middleware (`core/middleware.py`), 6. Flick-Specific Error Handling Architecture, Backend Error Handling (DRF, Exceptions & Middleware)

### Community 131 - "MatchReactionView"
Cohesion: 0.29
Nodes (3): MatchReaction, Meta, MatchReactionView

### Community 132 - ".reconcile"
Cohesion: 0.13
Nodes (3): Command, map_swipe_reaction(), reconcile_historical_interactions()

### Community 133 - "SessionPage.tsx"
Cohesion: 0.03
Nodes (74): lucide-react@^0.577.0, BoundedOverscroll(), BoundedOverscrollProps, SharedElementProps, CurtainCallMatchModal(), CurtainCallMatchModalProps, MatchMovie, SalonPassShareModal() (+66 more)

### Community 136 - "CandidateRetrievalAndEligibilityTests"
Cohesion: 0.05
Nodes (3): FilmNoirClassifier, WorldCinemaClassifier, CandidateRetrievalAndEligibilityTests

### Community 137 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, jsdom@^30.1.3, tailwindcss@^4.1.18, @testing-library/jest-dom@^7.0.1, @testing-library/react@^16.3.3, @types/node@^24.10.1, @types/react-dom@^19.2.3, vitest@^5.1.0 (+4 more)

### Community 142 - "admin.py"
Cohesion: 0.20
Nodes (11): CustomUserAdmin, GenreAdmin, MatchAdmin, MovieAdmin, MovieStreamingAvailabilityAdmin, SessionAdmin, SessionStatsAdmin, StreamingProviderAdmin (+3 more)

### Community 143 - "PollTmdbChangesCommandTests"
Cohesion: 0.18
Nodes (3): TmdbChangesCheckpoint, Meta, PollTmdbChangesCommandTests

### Community 144 - "CorrectSyntheticM1RecordsTest"
Cohesion: 0.16
Nodes (4): _resolve_staff_user(), _build_candidate_queryset(), CorrectSyntheticM1RecordsTest, _guard_pass()

### Community 145 - "PasswordResetSecurityTests"
Cohesion: 0.07
Nodes (3): EmailOrUsernameModelBackend, AuthenticationLoggingSecurityTests, PasswordResetSecurityTests

### Community 146 - "flick-frontend/package.json"
Cohesion: 0.15
Nodes (12): @types/qrcode@^1.5.6, @types/canvas-confetti@^1.9.0, @types/react@^19.2.5, typescript@~5.9.3, name, private, type, version (+4 more)

### Community 147 - "production_settings.py"
Cohesion: 0.28
Nodes (3): scrub_sentry_event(), scrub_value(), SentryScrubberTests

### Community 151 - "MovieSerializer"
Cohesion: 0.07
Nodes (8): MovieSerializer, Meta, MovieDetailMetadataTests, DiscoverView, CompleteCatalogueView, CuratorsSelectionView, SoloQuickPickView, YourArchiveView

### Community 160 - "batch_sync_prelaunch.py"
Cohesion: 0.27
Nodes (3): Command, _make_session(), _tmdb_get()

### Community 164 - "TokenAuthMiddleware"
Cohesion: 0.29
Nodes (3): get_user_from_token_key(), TokenAuthMiddleware, TokenAuthMiddlewareStack()

### Community 165 - "vite.config.ts"
Cohesion: 0.22
Nodes (6): @tailwindcss/vite@^4.1.18, vite@^7.2.4, @vitejs/plugin-react@^5.1.1, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 167 - "4xx — Client-Side Errors"
Cohesion: 0.17
Nodes (12): 4xx — Client-Side Errors, HTTP 400 Bad Request, HTTP 401 Unauthorized, HTTP 403 Forbidden, HTTP 404 Not Found, HTTP 405 Method Not Allowed, HTTP 408 Request Timeout, HTTP 409 Conflict (+4 more)

### Community 178 - "Flick — HTTP Status Codes, Server Logs & Error-Handling Reference"
Cohesion: 0.20
Nodes (9): 10. Glossary of Key Technical Terms, 1. Quick-Reference Cheat Sheet, 2. What Are HTTP Status Codes?, 8. Frontend & Build-Related Numbers, At a Glance: What Do These Numbers Mean?, Flick — HTTP Status Codes, Server Logs & Error-Handling Reference, Port Numbers, Table of Contents (+1 more)

### Community 180 - "verify-batch-b-browser.js"
Cohesion: 0.21
Nodes (5): puppeteer-core@^25.16.0, SCREENSHOT_DIR, SCREENSHOT_DIR, SCREENSHOT_DIR, puppeteer-core

### Community 181 - "LocalizedGenreRetrievalTests"
Cohesion: 0.10
Nodes (3): LocalizedGenreRetrievalTests, fake_ingest(), fake_ingest()

### Community 184 - "Session"
Cohesion: 0.05
Nodes (36): CollaborativeAgreement, Genre, Match, Meta, MovieStreamingAvailability, Meta, Session, SessionOccasionState (+28 more)

### Community 186 - "2xx — Successful Responses"
Cohesion: 0.40
Nodes (5): 2xx — Successful Responses, HTTP 200 OK, HTTP 201 Created, HTTP 202 Accepted, HTTP 204 No Content

### Community 188 - "5. Deep Dive: HTTP 304 Not Modified & Caching"
Cohesion: 0.40
Nodes (5): 5. Deep Dive: HTTP 304 Not Modified & Caching, Conditional Requests (ETag & Last-Modified), How Browser Caching Works, How Caching Is Implemented in Flick, When 304 Is Healthy vs When It Is a Problem

### Community 193 - "7. Background Queue & Worker Numbers"
Cohesion: 0.40
Nodes (5): 7. Background Queue & Worker Numbers, Queue Priorities & Fair Scheduling Quotas, Retry Limits, Exponential Backoff & Quarantine, TMDB Dual-Bucket Rate Limiter Constants, Worker Leases, Fencing Tokens & Heartbeats

### Community 195 - "Implementation Plan: Batch 4 — Historical Interaction Reconciliation and Identity Linking"
Cohesion: 0.40
Nodes (4): Architecture & Data Decisions, Implementation Plan: Batch 4 — Historical Interaction Reconciliation and Identity Linking, Risks and Mitigations, Work Breakdown & Dependencies

### Community 198 - "Movie"
Cohesion: 0.06
Nodes (10): Command, Command, Command, Command, Movie, StreamingProvider, _movie_contains(), _movie_get() (+2 more)

### Community 201 - "Batch 4: Historical Interaction Reconciliation & Identity Linking — Task List"
Cohesion: 0.50
Nodes (3): Batch 4: Historical Interaction Reconciliation & Identity Linking — Task List, Checkpoint 3: Batch 4 Complete, Phase 3: Durable Taste Engine & Tombstone Anonymization

### Community 204 - "4. Deciphering Server Logs & Trailing Numbers"
Cohesion: 0.29
Nodes (7): 4. Deciphering Server Logs & Trailing Numbers, Anatomy of a Django/Daphne Access Log, What Do the Trailing Numbers Mean? (The 55 vs 1989 Mystery), Why does `/api/curators-selection/` show `200 1989`?, Why does `/api/users/profile/` show `200 55`?, Why does `GET /api/movies/` show `304 -` or `304 0`?, WSGI vs ASGI Logging Differences

### Community 211 - "InMemoryTokenBucket"
Cohesion: 0.15
Nodes (5): InMemoryTokenBucket, 1. The Movie Database (TMDB), 2. Redis, 3. PostgreSQL & SQLite, External Service Failure Modes (TMDB, Redis, Postgres)

### Community 313 - "PostgreSQLQueueConcurrencyTests"
Cohesion: 0.12
Nodes (3): PostgreSQLQueueConcurrencyTests, do_enqueue(), worker_task()

## Knowledge Gaps
- **139 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Movie` connect `Movie` to `TestIngestionAndProvenance`, `_make_movie`, `ProposalExecutionWorker`, `HardConstraints`, `run_staleness_sweep`, `DoubleFeatureService`, `transition_movie_classification`, `CatalogueJob`, `SessionLifecycleAndQuestionnaireRecoveryTests`, `CatalogueFuzzySearchTests`, `tmdb.py`, `test_catalogue_eligibility.py`, `HardConstraintFilter`, `UserPreferenceData`, `Phase6BatchBBackendTests`, `Phase1EndToEndScenarioTestCase`, `AuthenticationAndPermissionTests`, `ScreeningSessionResultsAndStatsPersistenceTests`, `InteractionLog`, `recalculate_movie_eligibility`, `DeckStateFunctionalTests`, `test_batch5_personalization.py`, `SoloQuickPickRetrievalAndMoodTests`, `merge_guest_activity`, `TestIndianLanguageDiscovery`, `SwipeAndMatchingTests`, `SoloQuickPickService`, `BoutiqueManifestCompilationTests`, `patch`, `DeckStateError`, `enrichment_handlers.py`, `TMDBAPIError`, `DeckStateAPITests`, `FunctionalAndMobileAuditVerificationTests`, `MatchListFilteringSecurityTests`, `PrivacySafeInviteAttributionTests`, `TestIndianLanguageDiscovery`, `get_tmdb_session`, `AffinityEvaluationTests`, `ClassicVaultEraFilterTests`, `SemanticEmbeddingService`, `views.py`, `SessionHistoryTests`, `ArchiveShelvesService`, `DeleteAccountEndpointTests`, `django_db`, `.schedule_taste_sync`, `MovieQuerySetRestrictionTests`, `DynamicMovieCatalogueTests`, `core/urls.py`, `TmdbChangesService`, `.enqueue`, `SoloQuickPickViewTests`, `.handle`, `StreamingFilterAuditTests`, `.get_recommendations`, `CandidateRetrievalAndEligibilityTests`, `Command`, `Pre1990ReleasePeriodFilterTests`, `SwipeFailureRecoveryAndEdgeCaseTests`, `admin.py`, `PollTmdbChangesCommandTests`, `CorrectSyntheticM1RecordsTest`, `_validate_candidate`, `SuperLikePersistenceAndAttributionTests`, `MovieSerializer`, `IntelligenceModelsTestCase`, `MotionAndSessionRegressionAuditTests`, `InteractionLogProcessingStatusTests`, `PaginationAndResourceLimitTests`, `.classify_pool`, `CoreUserExperienceRepairTests`, `batch_sync_prelaunch.py`, `DiscoverTests`, `TasteEngineTemporalAndCreditsTests`, `SwipeUndoViewInverseParityTests`, `QueueLifecycleAndProvenanceCorrectionTest`, `.handle`, `LimitValidationTest`, `._record_interactions`, `LocalizedGenreRetrievalTests`, `WatchlistTests`, `SessionQueryOptimizationTests`, `Session`, `RecommendationDiscoveryTests`, `PostgreSQLQueueConcurrencyTests`?**
  _High betweenness centrality (0.268) - this node is a cross-community bridge._
- **Are the 154 inferred relationships involving `Movie` (e.g. with `Command` and `Command`) actually correct?**
  _`Movie` has 154 INFERRED edges - model-reasoned connections that need verification._
- **Should `HomePage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05639097744360902 - nodes in this community are weakly interconnected._
- **Why does `6. Flick-Specific Error Handling Architecture` connect `6. Flick-Specific Error Handling Architecture` to `apiRequest`, `Flick — HTTP Status Codes, Server Logs & Error-Handling Reference`, `InMemoryTokenBucket`?**
  _High betweenness centrality (0.246) - this node is a cross-community bridge._
- **Are the 96 inferred relationships involving `Session` (e.g. with `MatchConsumer` and `SessionDetailSerializer`) actually correct?**
  _`Session` has 96 INFERRED edges - model-reasoned connections that need verification._
- **Should `SessionDetailSerializer` be split into smaller, more focused modules?**
  _Cohesion score 0.10276679841897234 - nodes in this community are weakly interconnected._
- **Why does `apiRequest()` connect `apiRequest` to `HomePage.tsx`, `ProfilePage.tsx`, `trackEvent`, `SessionPage.tsx`, `DiscoverPage.tsx`, `ThemeContext.tsx`, `ConstraintExhaustionNoticeModal.tsx`, `trackEvent`?**
  _High betweenness centrality (0.245) - this node is a cross-community bridge._