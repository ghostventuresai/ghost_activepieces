import {
  DedupeStrategy,
  httpClient,
  HttpMethod,
  Polling,
  pollingHelper,
} from '@activepieces/pieces-common';
import {
  AppConnectionValueForAuthProperty,
  createTrigger,
  TriggerStrategy,
} from '@activepieces/pieces-framework';
import dayjs from 'dayjs';
import { googleFormsCommon, googleFormsAuth, getAccessToken, GoogleFormsAuthValue } from '../common/common';

export const newResponse = createTrigger({
  auth: googleFormsAuth,
  name: 'new_response',
  displayName: 'New Response',
  description: 'Triggers when there is new response',
  props: {
    form_id: googleFormsCommon.form_id,
    include_team_drives: googleFormsCommon.include_team_drives,
  },
  sampleData: {
    responseId:
      'ACYDBNhZI4SENjOwT4QIcXOhgco3JhuLftjpLspxETYljVZofOWuqH7bxKQqJWDwGw2IFqE',
    createTime: '2023-04-01T03:19:28.889Z',
    lastSubmittedTime: '2023-04-01T03:19:28.889881Z',
    answers: {
      '5bdc4001': {
        questionId: '5bdc4001',
        textAnswers: {
          answers: [
            {
              value: 'test',
            },
          ],
        },
      },
      '283d759e': {
        questionId: '283d759e',
        textAnswers: {
          answers: [
            {
              value: 'نعم',
            },
          ],
        },
      },
      '46f3e9cf': {
        questionId: '46f3e9cf',
        textAnswers: {
          answers: [
            {
              value: 'test',
            },
          ],
        },
      },
    },
  },
  type: TriggerStrategy.POLLING,
  async test(ctx) {
    return await pollingHelper.test(polling, ctx);
  },
  async onEnable(ctx) {
    await pollingHelper.onEnable(polling, {
      auth: ctx.auth,
      store: ctx.store,
      propsValue: ctx.propsValue,
    });
  },
  async onDisable(ctx) {
    await pollingHelper.onDisable(polling, {
      auth: ctx.auth,
      store: ctx.store,
      propsValue: ctx.propsValue,
    });
  },
  async run(ctx) {
    return await pollingHelper.poll(polling, ctx);
  },
});

const polling: Polling<AppConnectionValueForAuthProperty<typeof googleFormsAuth>, { form_id: string }> = {
  strategy: DedupeStrategy.TIMEBASED,
  items: async ({ auth, propsValue, lastFetchEpochMS }) => {
    const items = await getResponses(
      auth,
      propsValue.form_id,
      lastFetchEpochMS === 0 ? null : dayjs(lastFetchEpochMS).toISOString()
    );

    return items
      .sort(
        (a, b) =>
          new Date(b.lastSubmittedTime).getTime() -
          new Date(a.lastSubmittedTime).getTime()
      )
      .map((item) => ({
        epochMilliSeconds: dayjs(item.lastSubmittedTime).valueOf(),
        data: item,
      }));
  },
};

const getResponses = async (
  authentication: GoogleFormsAuthValue,
  form_id: string,
  startDate: string | null
): Promise<{ lastSubmittedTime: string }[]> => {
  const accessToken = await getAccessToken(authentication);
  const collected: { lastSubmittedTime: string }[] = [];
  let pageToken: string | undefined = undefined;

  do {
    const queryParams: Record<string, string> = { pageSize: '1000' };
    if (startDate) {
      queryParams['filter'] = 'timestamp > ' + startDate;
    }
    if (pageToken) {
      queryParams['pageToken'] = pageToken;
    }

    const response = await httpClient.sendRequest<{
      responses?: { lastSubmittedTime: string }[];
      nextPageToken?: string;
    }>({
      url: `https://forms.googleapis.com/v1/forms/${form_id}/responses`,
      method: HttpMethod.GET,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      queryParams,
    });

    const batch = Array.isArray(response.body.responses) ? response.body.responses : [];
    for (const item of batch) collected.push(item);
    pageToken = response.body.nextPageToken;
  } while (pageToken);

  return collected;
};
