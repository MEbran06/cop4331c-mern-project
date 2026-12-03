import { ThemedBox } from '@/components/ThemedBox';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/theme';
import { DotGrid, StripeBand } from '@/components/decor';
import { ButtonHeader } from '@/components/ButtonHeader';
import { ImperativeRouter, useLocalSearchParams, useRouter } from 'expo-router';
import { fonts, spacing, Theme } from '@/constants/theme';
import { PageContainer } from '@/components/PageContainer';
import { ThemedDisplayTitle } from '@/components/ThemedInputs';
import { VerificationBox } from '@/components/CodeBox';
import { ScrollableSection } from '@/components/ScrollableSection';
import { ArrowButton } from '@/components/ThemedButton';
import { useState, useMemo } from 'react';
import { requestPasswordReset, verifyResetCode } from '@/utils/api';
import { ApiRequest } from '@events/api';
import { useApi } from '@/hooks/useApi';

async function handleResetCode(code: string, email: string, router: ImperativeRouter, api: ApiRequest) {
    const resetToken = await verifyResetCode(email, code, api);
    router.push({pathname:"/new-password", params:{resetToken: resetToken}});
}

export default function PasswordReset() {
    const { theme } = useTheme();
    const styles = useMemo(() => stylesGen(theme), [theme]);
    const router = useRouter();
    const { email } = useLocalSearchParams<{ email: string}>();
    const [code, setCode] = useState('');
    const [error, setError] = useState<string>();
    const [resent, setResent] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const api = useApi();
    return (
        <PageContainer>
            <ButtonHeader onAction={() => router.back()} buttonType='arrow-left' theme={theme}>
                <Text>step 2 of 3</Text>
            </ButtonHeader>
            <ScrollableSection>
            <View style={styles.headerWrapper}>
                <ThemedBox theme={theme} size={120} icon='mail'/>
                <DotGrid color={theme.ink} />
            </View>
            <ThemedDisplayTitle fontSize={54} theme={theme} text="enter the" highlight='reset code'/>
            <Text style={{color: theme.muted, fontFamily: fonts.body, marginTop: 10}}>
                If an account exists for <Text style={{fontFamily: fonts.bodyBold}}>{email}</Text>, a 6-digit code is on its way.
            </Text>
            <VerificationBox theme={theme} value={code} onChangeText={setCode} />
            {!!error && <Text style={styles.fieldError}>*{error}</Text>}
            <View style={{marginTop: spacing.gap}}>
                <ArrowButton disabled={code.length < 6} loading={submitting} theme={theme} label='continue' onPress={async () => {
                    setSubmitting(true);
                    setError(undefined);
                    try {
                        await handleResetCode(code, email, router, api);
                    } catch (err) {
                        setError(err instanceof Error ? err.message : 'Could not reach the server. Try again.');
                    } finally {
                        setSubmitting(false);
                    }
                    
                }}/>
            </View>
            <View style={styles.helpBox}>
                <Text style={styles.helpText}>
                    Didn't get it? Check your spam folder. The code expires in 15 minutes.
                </Text>
                <View style={styles.helpLinks}>
                    <Text onPress={async () => {
                        setError(undefined);  // an old "invalid code" no longer applies
                        setResent(false);     // so a second resend shows the message again
                        try {
                            // the reset code comes from forgot-password, not the sign-up resend
                            await requestPasswordReset(email, api);
                            setResent(true);
                            setCode('');      // the old code won't work any more
                        } catch (err) {
                            setError(err instanceof Error ? err.message : 'Could not reach the server. Try again.');
                        }
                    }} style={styles.helpLink}>resend code</Text>
                </View>
                {resent && (
                    <Text style={styles.resentText}>New code sent to {email}. The old one no longer works.</Text>
                )}
            </View>
            </ScrollableSection>
            <StripeBand ink={theme.ink} background={theme.card} style={{ position: 'absolute', left: 0, right: 0, bottom: 0}} />
        </PageContainer>
    );
}

const stylesGen = (theme: Theme) => StyleSheet.create({
    headerWrapper: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-end",
        marginTop: spacing.gap
    },
    helpBox: {
        marginTop: spacing.gap,
        marginBottom: 48, // keeps the box clear of the stripe band at the bottom
        padding: 14,
        gap: 12,
        borderWidth: theme.borderWidth,
        borderColor: theme.ink,
        backgroundColor: theme.card
    },
    fieldError: {
        fontFamily: fonts.label,
        fontSize: 12,
        letterSpacing: 1,
        textTransform: 'uppercase',
        color: theme.primaryText,
        marginTop: 6,
    },
    helpText: {
        fontFamily: fonts.body,
        fontSize: 13,
        lineHeight: 18,
        color: theme.ink
    },
    // confirmation under the links after "resend code"
    resentText: {
        fontFamily: fonts.bodyBold,
        fontSize: 13,
        lineHeight: 18,
        color: theme.ink
    },
    helpLinks: {
        flexDirection: "row",
        gap: 16
    },
    helpLink: {
        fontFamily: fonts.label,
        fontSize: 13,
        letterSpacing: 1,
        textTransform: "uppercase",
        color: theme.ink,
        borderBottomWidth: 2,
        borderBottomColor: theme.ink
    }
});