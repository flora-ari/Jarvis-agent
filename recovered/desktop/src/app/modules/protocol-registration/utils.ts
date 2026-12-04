
const isAccountAuthorizationUrl = (value)=>{
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password && !url.port && [
            'auth.today.ai',
            'auth.todayai.dev'
        ].includes(url.hostname) && url.pathname === '/api/auth/oauth2/authorize' && url.searchParams.getAll('redirect_uri').length === 1 && url.searchParams.get('redirect_uri') === 'today-connector://auth/callback';
    } catch  {
        return false;
    }
};

;

export { isAccountAuthorizationUrl };
