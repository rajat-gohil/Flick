from django.contrib import admin
from django.db.models import Count, Max, Q
from unfold.admin import ModelAdmin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import User
from .models import (
    Movie, Genre, Session, Swipe, Match,
    UserProfile, WatchlistItem, StreamingProvider,
    MovieStreamingAvailability, SessionStats,
    InteractionLog, UserTasteProfile,
)

# Register your models here
@admin.register(Movie)
class MovieAdmin(admin.ModelAdmin):
    list_display = ('title', 'tmdb_id', 'release_date', 'rating', 'original_language')
    list_filter = ('original_language', 'genres', 'release_date')
    search_fields = ('title', 'tmdb_id')
    filter_horizontal = ('genres',)
    readonly_fields = ('created_at',)

@admin.register(Genre)
class GenreAdmin(admin.ModelAdmin):
    list_display = ('name', 'tmdb_id', 'industry')
    list_filter = ('industry',)
    search_fields = ('name', 'tmdb_id')

@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ('code', 'host', 'guest', 'genre', 'industry', 'created_at', 'ended_at')
    list_filter = ('industry', 'created_at', 'ended_at')
    search_fields = ('code', 'host__username', 'guest__username')
    readonly_fields = ('created_at', 'ended_at')

@admin.register(Swipe)
class SwipeAdmin(admin.ModelAdmin):
    list_display = ('user', 'session', 'movie', 'reaction', 'created_at')
    list_filter = ('reaction', 'created_at', 'session__genre')
    search_fields = ('user__username', 'movie__title')
    readonly_fields = ('created_at',)

@admin.register(Match)
class MatchAdmin(admin.ModelAdmin):
    list_display = ('session', 'movie', 'created_at')
    list_filter = ('created_at', 'session__genre')
    search_fields = ('movie__title', 'session__code')
    readonly_fields = ('created_at',)

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'email_verified', 'social_provider', 'created_at')
    list_filter = ('email_verified', 'social_provider', 'created_at')
    search_fields = ('user__username', 'user__email', 'social_id')
    readonly_fields = ('created_at', 'updated_at')

@admin.register(WatchlistItem)
class WatchlistItemAdmin(admin.ModelAdmin):
    list_display = ('user', 'movie', 'session', 'added_at')
    list_filter = ('added_at',)
    search_fields = ('user__username', 'movie__title')
    readonly_fields = ('added_at',)

@admin.register(StreamingProvider)
class StreamingProviderAdmin(admin.ModelAdmin):
    list_display = ('name', 'country_code', 'is_active', 'website_url')
    list_filter = ('country_code', 'is_active')
    search_fields = ('name',)

@admin.register(MovieStreamingAvailability)
class MovieStreamingAvailabilityAdmin(admin.ModelAdmin):
    list_display = ('movie', 'provider', 'monetization_type', 'last_updated')
    list_filter = ('monetization_type', 'provider__country_code', 'last_updated')
    search_fields = ('movie__title', 'provider__name')
    readonly_fields = ('last_updated',)

@admin.register(SessionStats)
class SessionStatsAdmin(admin.ModelAdmin):
    list_display = ('session', 'total_swipes', 'total_matches', 'quality_score', 'ended_by')
    search_fields = ('session__code',)


class SoloSessionFilter(admin.SimpleListFilter):
    title = 'Flow'
    parameter_name = 'flow'

    def lookups(self, request, model_admin):
        return (
            ('solo', 'Solo Quick-Pick'),
            ('duo', '2-Player Sessions'),
        )

    def queryset(self, request, queryset):
        if self.value() == 'solo':
            return queryset.filter(event_type__in=('solo_shortlist', 'solo_pass', 'solo_watch_tonight'))
        if self.value() == 'duo':
            return queryset.filter(session__isnull=False)
        return queryset


@admin.register(InteractionLog)
class InteractionLogAdmin(admin.ModelAdmin):
    list_display = ('user', 'event_type', 'movie', 'session', 'weight', 'processing_status', 'created_at')
    list_filter = (SoloSessionFilter, 'event_type', 'processing_status', 'created_at')
    search_fields = ('user__username', 'movie__title', 'session__code')
    readonly_fields = ('created_at', 'processed_at')
    date_hierarchy = 'created_at'

    def changelist_view(self, request, extra_context=None):
        solo_qs = InteractionLog.objects.filter(
            event_type__in=('solo_shortlist', 'solo_pass', 'solo_watch_tonight')
        )
        agg = solo_qs.aggregate(
            solo_users=Count('user_id', distinct=True),
            shortlisted=Count('id', filter=Q(event_type='solo_shortlist')),
            passed=Count('id', filter=Q(event_type='solo_pass')),
            watch_tonight=Count('id', filter=Q(event_type='solo_watch_tonight')),
        )
        recent_users = list(
            solo_qs.values('user__username')
            .annotate(
                shortlisted=Count('id', filter=Q(event_type='solo_shortlist')),
                passed=Count('id', filter=Q(event_type='solo_pass')),
                watch_tonight=Count('id', filter=Q(event_type='solo_watch_tonight')),
                last_active=Max('created_at'),
            )
            .order_by('-last_active')[:10]
        )
        extra_context = extra_context or {}
        extra_context['solo_summary'] = {
            **agg,
            'total_swipes': (agg['shortlisted'] or 0) + (agg['passed'] or 0),
            'recent_users': recent_users,
        }
        return super().changelist_view(request, extra_context=extra_context)


@admin.register(UserTasteProfile)
class UserTasteProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'version', 'viewing_rhythm', 'updated_at')
    search_fields = ('user__username',)
    readonly_fields = ('created_at', 'updated_at')

# Extend UserAdmin to show custom fields
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'is_staff', 'date_joined')
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'date_joined')
    search_fields = ('username', 'email', 'first_name', 'last_name')

# Re-register UserAdmin
admin.site.unregister(User)
admin.site.register(User, CustomUserAdmin)

# Customize admin site headers
admin.site.site_header = 'Flick Administration'
admin.site.site_title = 'Flick Admin'
admin.site.index_title = 'Flick Administration Dashboard'
