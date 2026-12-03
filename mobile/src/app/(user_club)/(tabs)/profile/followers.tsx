import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTheme } from '@/contexts/theme';
import { useSession } from '@/contexts/ctx';
import { useApi } from '@/hooks/useApi';
import { fonts } from '@/constants/theme';
import { PageContainer } from '@/components/PageContainer';
import { ButtonHeader } from '@/components/ButtonHeader';
import { ThemedDisplayTitle } from '@/components/ThemedInputs';
import { FollowerRow } from '@/components/FollowerRow';
import { fetchClubFollowers, Follower } from '@/utils/profiles';

const PAGE_SIZE = 20; // followers per request; the next page loads as you scroll

export default function FollowersPage() {
    const { theme } = useTheme();
    const { user } = useSession();
    const api = useApi();
    const router = useRouter();
    const [followers, setFollowers] = useState<Follower[]>(); // undefined until the first page arrives
    const [total, setTotal] = useState(0);
    const [error, setError] = useState<string>();                 // the first page failed
    const [loadMoreError, setLoadMoreError] = useState<string>(); // a later page failed
    const [loadingMore, setLoadingMore] = useState(false);

    // Refs change immediately, unlike state, so two quick onEndReached calls
    // can't both start a request.
    const isFetching = useRef(false);
    // Bumped on every reload, so a page that was still loading from before
    // doesn't get added to the fresh list.
    const loadId = useRef(0);

    // First page, every time the screen comes into view
    useFocusEffect(useCallback(() => {
        let active = true;
        if (!user) return () => { active = false; };

        loadId.current += 1;
        fetchClubFollowers(user.id, api, { limit: PAGE_SIZE }).then((page) => {
            if (!active) return;
            setFollowers(page.followers);
            setTotal(page.total);
            setError(undefined); // a reload that works clears an earlier failure
            setLoadMoreError(undefined);
        }).catch((err) => {
            // not an empty list: "No followers yet" would be wrong here
            if (active) setError(err instanceof Error ? err.message : 'Could not load followers. Try again.');
        });

        return () => { active = false; };
    }, [user, api]));

    // Next page, when the user scrolls near the bottom
    const loadMore = useCallback(() => {
        if (!user || !followers || followers.length >= total || isFetching.current) return;

        const thisLoad = loadId.current;
        isFetching.current = true;
        setLoadingMore(true);
        setLoadMoreError(undefined);

        fetchClubFollowers(user.id, api, { limit: PAGE_SIZE, skip: followers.length })
            .then((page) => {
                if (thisLoad !== loadId.current) return; // the list was reloaded meanwhile
                setFollowers((current) => {
                    // Someone who followed since the last page pushes the list down by one,
                    // so the new page can repeat a follower we already show. Skip those.
                    const shown = new Set((current ?? []).map((follower) => follower.id));
                    return [...(current ?? []), ...page.followers.filter((follower) => !shown.has(follower.id))];
                });
                setTotal(page.total);
            })
            .catch((err) => {
                // keep the followers already showing; the message goes under the list
                setLoadMoreError(err instanceof Error ? err.message : 'Could not load more followers.');
            })
            .finally(() => {
                isFetching.current = false;
                setLoadingMore(false);
            });
    }, [user, api, followers, total]);

    return (
        <PageContainer>
            <ButtonHeader onAction={() => router.back()} buttonType='arrow-left' theme={theme}/>
            <ThemedDisplayTitle fontSize={48} theme={theme} text='followers'/>

            {error ? (
                <Text style={{ fontFamily: fonts.body, color: theme.muted, marginTop: 10 }}>
                    {error}
                </Text>
            ) : !followers ? (
                <ActivityIndicator style={{ marginTop: 40 }} color={theme.ink}/>
            ) : (
                <FlatList
                    data={followers}
                    keyExtractor={(follower) => follower.id}
                    showsVerticalScrollIndicator={false}
                    style={{ marginTop: 10 }}
                    contentContainerStyle={{ borderWidth: theme.borderWidth, borderColor: theme.ink, marginBottom: 20 }}
                    renderItem={({ item, index }) => (
                        <FollowerRow theme={theme} follower={item} index={index}
                            style={index > 0 && { borderTopWidth: theme.borderWidth, borderTopColor: theme.ink }}/>
                    )}
                    onEndReached={loadMore}
                    onEndReachedThreshold={0.5} // start loading when half a screen from the bottom
                    ListFooterComponent={
                        loadingMore ? <ActivityIndicator style={{ padding: 14 }} color={theme.ink}/>
                        : loadMoreError ? (
                            <Text style={{ fontFamily: fonts.body, color: theme.muted, padding: 14 }}>
                                {loadMoreError} Scroll down to try again.
                            </Text>
                        ) : undefined
                    }
                    ListEmptyComponent={
                        <Text style={{ fontFamily: fonts.body, color: theme.muted, padding: 14 }}>
                            No followers yet.
                        </Text>
                    }
                />
            )}
        </PageContainer>
    );
}
