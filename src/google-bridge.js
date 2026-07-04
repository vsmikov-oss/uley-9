const { google } = require('googleapis');
const { OAuth2 } = google.auth;

const REFRESH_TOKEN = 'REFRESH_TOKEN_REMOVED'; // vsmikov@gmail.com
const CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID'; // Нужно будет подставить, если есть, или использовать дефолтный
const CLIENT_SECRET = 'YOUR_GOOGLE_CLIENT_SECRET';

const oauth2Client = new OAuth2(CLIENT_ID, CLIENT_SECRET);
oauth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

async function getRecentEmails(limit = 5) {
    try {
        const res = await gmail.users.messages.list({ userId: 'me', maxResults: limit });
        const messages = res.data.messages || [];
        const details = await Promise.all(messages.map(async (msg) => {
            const m = await gmail.users.messages.get({ userId: 'me', id: msg.id });
            const subject = m.data.payload.headers.find(h => h.name === 'Subject')?.value || 'No Subject';
            const from = m.data.payload.headers.find(h => h.name === 'From')?.value || 'Unknown';
            return { id: msg.id, subject, from, snippet: m.data.snippet };
        }));
        return details;
    } catch (err) {
        console.error('Gmail Error:', err);
        return [];
    }
}

async function getUpcomingEvents() {
    try {
        const res = await calendar.events.list({
            calendarId: 'primary',
            timeMin: new Date().toISOString(),
            maxResults: 10,
            singleEvents: true,
            orderBy: 'startTime',
        });
        return res.data.items || [];
    } catch (err) {
        console.error('Calendar Error:', err);
        return [];
    }
}

module.exports = { getRecentEmails, getUpcomingEvents };
