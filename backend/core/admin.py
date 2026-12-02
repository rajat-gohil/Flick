from django.contrib import admin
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


@admin.register(InteractionLog)
class InteractionLogAdmin(admin.ModelAdmin):
    list_display = ('user', 'event_type', 'movie', 'session', 'weight', 'processing_status', 'created_at')
    list_filter = ('event_type', 'processing_status', 'created_at')
    search_fields = ('user__username', 'movie__title', 'session__code')
    readonly_fields = ('created_at', 'processed_at')
    date_hierarchy = 'created_at'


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
