import type { FactionRender } from '@shared/factions/schema';
import { factionSpecialRuleLabel } from '@shared/factions/specialRule';
import {
  hasNonStandardHandLimit,
  hasNonStandardTreacheryCards,
  startingTreacheryCards,
  treacheryHandLimit,
} from '@shared/factions/treacheryCards';
import type { CSSProperties } from 'react';
import type { z } from 'zod';

import { CAPTURE_PROTOCOL } from '../../../../shared/asset-publishing/capture-protocol';
import { isLight } from '../../utils/contrast';
import { FormattedText, InlineFormattedText } from '../../utils/FormattedText';
import { LeaderToken } from '../leader/Leader';
import { Token } from '../token/Token';
import { TroopToken } from '../troop/Troop';
import styles from './Sheet.module.css';

type SheetProps = z.infer<typeof FactionRender.sheet>;

export const FactionSheet = (props: SheetProps & { page?: 1 | 2; embedded?: boolean }) => {
  return (
    <div
      className={styles.container}
      data-embedded={props.embedded || undefined}
      style={
        {
          '--header-bg-color': props.themeColor,
          '--header-text-color': isLight(props.themeColor) ? 'black' : 'white',
        } as CSSProperties
      }
    >
      {props.page !== 2 ? <FactionSheetPage1 {...props} /> : null}
      {props.page !== 1 ? <FactionSheetPage2 {...props} /> : null}
    </div>
  );
};

export function FactionSheetPage1(props: SheetProps) {
  return (
    <div className={styles.page} {...{ [CAPTURE_PROTOCOL.pageMarker.attribute]: '1' }}>
      <div className={`${styles.page_title} ${styles.title}`}>{props.name}</div>
      <div className={styles.emblem}>
        <Token emblem={props.emblem} background={props.background} />
      </div>
      <div className={styles.start}>
        <strong className={styles.head}>At start:</strong>{' '}
        <span className={styles.startingSpice} data-faction-starting-spice>
          <strong>Starting spice:</strong> {props.rules.spiceCount}
        </span>
        {hasNonStandardTreacheryCards(props.rules) ? (
          <>
            <span className={styles.setupSeparator} aria-hidden>
              ·
            </span>
            <span data-faction-starting-treachery>
              <strong>Treachery cards:</strong> {startingTreacheryCards(props.rules)}
            </span>
          </>
        ) : null}
        {hasNonStandardHandLimit(props.rules) ? (
          <>
            <span className={styles.setupSeparator} aria-hidden>
              ·
            </span>
            <span data-faction-hand-limit>
              <strong>Hand limit:</strong> {treacheryHandLimit(props.rules)}
            </span>
          </>
        ) : null}
        {props.rules.startText.trim().length > 0 ? (
          <>
            <span className={styles.setupSeparator} aria-hidden>
              ·
            </span>
            <span data-faction-start-instructions>
              <InlineFormattedText value={props.rules.startText} />
            </span>
          </>
        ) : null}
      </div>
      <div className={styles.revival} data-faction-revival>
        <strong className={styles.head}>Revival:</strong> <InlineFormattedText value={props.rules.revivalText} />
      </div>
      <div className={styles.rules}>
        <div className={styles.subtitle}>Advantages</div>
        {props.rules.advantages.map((rule, index) => (
          <div className={styles.rule} key={`${index}-${rule.title ?? ''}`}>
            {rule.title && (
              <div className={styles.head}>
                {rule.title}
                {rule.karama && '*'}:&nbsp;
              </div>
            )}
            <div className={styles.text}>
              <FormattedText value={rule.text} />
            </div>
          </div>
        ))}
        <div className={styles.subtitle}>Alliance</div>
        <div className={styles.rule}>
          <div className={styles.text}>
            <FormattedText value={props.rules.alliance.text} />
          </div>
        </div>
        <div className={styles.subtitle}>{factionSpecialRuleLabel(props.rules.fate.label)}</div>
        <div className={styles.rule}>
          {props.rules.fate.title && <div className={styles.head}>{props.rules.fate.title}</div>}
          <div className={styles.text}>
            <FormattedText value={props.rules.fate.text} />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Whether a faction has a second sheet page at all.
 * Exported because a surface that offers page 2 has to ask before offering it, and asking a different question than the renderer answers is how a preview ends up showing page 1 twice.
 */
export function hasSheetPage2(faction: Pick<SheetProps, 'rules' | 'troops' | 'leaders'>): boolean {
  return (
    faction.rules.advantages.some((rule) => !!rule.karama) || faction.troops.length > 0 || faction.leaders.length > 0
  );
}

export function FactionSheetPage2(props: SheetProps) {
  return (
    <>
      {hasSheetPage2(props) ? (
        <div className={styles.page} {...{ [CAPTURE_PROTOCOL.pageMarker.attribute]: '2' }}>
          <div className={`${styles.page_subtitle} ${styles.subtitle}`}>Karama effects</div>
          <div className={styles.details}>
            <div className={styles.karama}>
              {props.rules.advantages
                .filter((r) => !!r.karama)
                .map((rule, index) => (
                  <div className={styles.rule} key={`${index}-${rule.title ?? ''}`}>
                    <div className={styles.head}>{rule.title}:&nbsp;</div>
                    <div className={styles.text}>
                      <FormattedText value={rule.karama ?? ''} />
                    </div>
                  </div>
                ))}
            </div>
            {props.troops.length > 0 && (
              <>
                <div className={styles.subtitle}>Troops</div>
                <div className={styles.troops}>
                  {props.troops.map((troop) => (
                    <div key={`${troop.image}-${troop.name}`} className={styles.troop}>
                      <div className={styles.troopArtwork}>
                        <TroopToken
                          background={props.background}
                          image={troop.image}
                          hue={troop.hue}
                          star={troop.star}
                          striped={troop.striped}
                        />
                      </div>
                      <section>
                        <div className={`${styles.head} ${styles.troopHeading}`}>
                          <span>{troop.name}</span>
                          <span className={styles.troopSupply} data-faction-troop-supply>
                            ×{troop.count}
                          </span>
                        </div>
                        <div className={styles.text}>
                          <FormattedText value={troop.description} />
                        </div>
                      </section>

                      {troop.back && (
                        <>
                          <img className={styles.icon} src="/vector/icon/flip.svg" alt="Flip" />
                          <div>to:</div>
                          <div className={styles.troopArtwork}>
                            <TroopToken
                              background={props.background}
                              image={troop.back.image}
                              star={troop.back.star}
                              hue={troop.back.hue}
                              striped={troop.back.striped}
                            />
                          </div>
                          <section>
                            <div className={styles.head}>{troop.back.name}</div>
                            <div className={styles.text}>
                              <FormattedText value={troop.back.description} />
                            </div>
                          </section>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {props.leaders.length > 0 && (
              <>
                <div className={styles.subtitle}>Leaders</div>
                <div className={styles.leaders}>
                  {props.leaders.map((leader) => (
                    <div key={leader.image}>
                      <LeaderToken
                        background={props.background}
                        image={leader.image}
                        emblem={props.emblem}
                        name={leader.name}
                        strength={leader.strength}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
      {/* {extras && extras.length > 0 && (
          <div className={styles.page_dynamic}>
            {extras.map((extra) => (
              <>
                <div className={styles.subtitle}>{extra.name}</div>
                <div className={styles.text}>
                  <FormattedText value={extra.description} />
                </div>
                <div className={styles.extra}>
                  {extra.items.map((item) => (
                    <div key={item.url}>
                      <img src={item.url} alt={item.url} />
                      {item?.description && (
                        <div className={styles.text}>
                          <FormattedText value={item.description} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ))}
          </div>
        )} */}
    </>
  );
}
