import { ThemedBox } from '@/components/ThemedBox';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/theme';
import { DotGrid, StripeBand } from '@/components/decor';
import { ButtonHeader } from '@/components/ButtonHeader';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { fonts, spacing, Theme } from '@/constants/theme';
import { PageContainer } from '@/components/PageContainer';
import { ThemedDisplayTitle } from '@/components/ThemedInputs';
import { VerificationBox } from '@/components/CodeBox';
import { ScrollableSection } from '@/components/ScrollableSection';
import { ArrowButton } from '@/components/ThemedButton';
import { useState, useMemo } from 'react';
import { useApi } from '@/hooks/useApi';
import { ApiRequest } from '@events/api';
import { resendVerification, verifyEmail } from '@/utils/api';
import { useSession } from '@/contexts/ctx';

async function handleVerification(code: string, email: string, api: ApiRequest) {
    const token = await verifyEmail(email, code, api);
    return token;
}

export default function Verify() {
    const { theme } = useTheme();
    const styles = useMemo(() => stylesGen(theme), [theme]);
    const router = useRouter();
    const { email } = useLocalSearchParams<{ email: string }>();
    const [code, setCode] = useState('');
    const api = useApi();
    const {signIn} = useSession();
    const [submitting, setSubmitting] = useState(false);
    const [verifyError, setVerifyError] = useState<string>();
    const [resent, setResent] = useState(false);
    return (
        <PageContainer>
            <ButtonHeader onAction={() => router.back()} buttonType='arrow-left' theme={theme}>
                <Text>step 2 of 2</Text>
            </ButtonHeader>
            <ScrollableSection>
            <View style={styles.headerWrapper}>
                <ThemedBox theme={theme} size={120} icon='mail'/>
                <DotGrid color={theme.ink} />
            </View>
            <ThemedDisplayTitle fontSize={54} theme={theme} text="check your" highlight='email'/>
            <Text style={{color: theme.muted, fontFamily: fonts.body, marginTop: 10}}>
                We sent a 6-digit code to <Text style={{fontFamily: fonts.bodyBold}}>{email}</Text>. Enter it below to finish signing up.
            </Text>
            <VerificationBox theme={theme} value={code} onChangeText={setCode} />
            {!!verifyError && <Text style={styles.fieldError}>*{verifyError}</Text>}
            <View style={{marginTop: spacing.gap}}>
                <ArrowButton onPress={async () => {
                    setSubmitting(true);
                    try {
                        const token = await handleVerification(code, email, api);
                        await signIn(token);
                    } catch (err) {
                        setVerifyError(err instanceof Error ? err.message : 'Could not reach the server. Try again.');
                    } finally {
                        setSubmitting(false);
                    }
                   
                    
                }} disabled={code.length < 6} loading={submitting} theme={theme} label='verify and continue'/>
            </View>
            <View style={styles.helpBox}>
                <Text style={styles.helpText}>
                    Didn't get it? Check your spam folder. The code expires in 15 minutes.
                </Text>
                <View style={styles.helpLinks}>
                    <Text style={styles.helpLink} onPress={async () => {
                        setVerifyError(undefined); // an old "invalid code" no longer applies
                        setResent(false);          // so a second resend shows the message again
                        try {
                            await resendVerification(email, api);
                            setResent(true);
                            setCode('');           // the old code won't work any more
                        } catch (err) {
                            setVerifyError(err instanceof Error ? err.message : 'Could not reach the server. Try again.');
                        }
                        
                    }}>resend code</Text>
                    <Text style={styles.helpLink} onPress={() => router.back()}>wrong email?</Text>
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