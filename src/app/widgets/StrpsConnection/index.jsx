import cx from 'classnames';
import React from 'react';
import Space from 'app/components/Space';
import Widget from 'app/components/Widget';
import i18n from 'app/lib/i18n';
import ConnectionWidget from '../Connection';
import Connection from './Connection';
import { LAYOUT_COMPACT, LAYOUT_STATUS } from './constants';
import styles from './index.styl';

// Has the behavior and the connection settings of the Connection widget, with another view
class StrpsConnectionWidget extends ConnectionWidget {
    getInitialState() {
      return {
        ...super.getInitialState(),
        layout: this.config.get('layout', LAYOUT_STATUS)
      };
    }

    componentDidUpdate(prevProps, prevState) {
      super.componentDidUpdate(prevProps, prevState);
      this.config.set('layout', this.state.layout);
    }

    render() {
      const { minimized, isFullscreen, layout } = this.state;
      const actions = this.actions;

      return (
        <Widget aria-label="Strps Connection widget" fullscreen={isFullscreen}>
          <Widget.Header>
            <Widget.Title>
              <Widget.Sortable className={this.props.sortable.handleClassName}>
                <i aria-hidden="true" className="fa fa-bars" />
                <Space width="8" />
              </Widget.Sortable>
              {i18n._('Strps Connection')}
            </Widget.Title>
            <Widget.Controls className={this.props.sortable.filterClassName}>
              <Widget.Button
                aria-label={minimized ? 'Expand' : 'Collapse'}
                aria-expanded={!minimized}
                disabled={isFullscreen}
                title={minimized ? i18n._('Expand') : i18n._('Collapse')}
                onClick={actions.toggleMinimized}
              >
                <i
                  aria-hidden="true"
                  className={cx(
                    'fa',
                    'fa-fw',
                    { 'fa-chevron-up': !minimized },
                    { 'fa-chevron-down': minimized }
                  )}
                />
              </Widget.Button>
              <Widget.DropdownButton
                aria-label="More options"
                title={i18n._('More')}
                toggle={<i aria-hidden="true" className="fa fa-ellipsis-v" />}
                onSelect={(eventKey) => {
                  if (eventKey === 'fullscreen') {
                    actions.toggleFullscreen();
                  } else if (eventKey === 'remove') {
                    this.props.onRemove();
                  } else {
                    this.setState({ layout: eventKey });
                  }
                }}
              >
                <Widget.DropdownMenuItem header>
                  {i18n._('Layout')}
                </Widget.DropdownMenuItem>
                {[
                  { value: LAYOUT_STATUS, label: i18n._('Status card') },
                  { value: LAYOUT_COMPACT, label: i18n._('Compact') }
                ].map(({ value, label }) => (
                  <Widget.DropdownMenuItem key={value} eventKey={value} active={layout === value}>
                    {label}
                  </Widget.DropdownMenuItem>
                ))}
                <Widget.DropdownMenuItem divider />
                <Widget.DropdownMenuItem eventKey="fullscreen">
                  <i
                    aria-hidden="true"
                    className={cx(
                      'fa',
                      'fa-fw',
                      { 'fa-expand': !isFullscreen },
                      { 'fa-compress': isFullscreen }
                    )}
                  />
                  <Space width="4" />
                  {!isFullscreen ? i18n._('Enter Full Screen') : i18n._('Exit Full Screen')}
                </Widget.DropdownMenuItem>
                <Widget.DropdownMenuItem eventKey="remove">
                  <i aria-hidden="true" className="fa fa-fw fa-times" />
                  <Space width="4" />
                  {i18n._('Remove Widget')}
                </Widget.DropdownMenuItem>
              </Widget.DropdownButton>
            </Widget.Controls>
          </Widget.Header>
          <Widget.Content
            aria-hidden={minimized}
            className={cx(
              styles.widgetContent,
              { [styles.hidden]: minimized }
            )}
          >
            <Connection state={this.state} actions={actions} />
          </Widget.Content>
        </Widget>
      );
    }
}

export default StrpsConnectionWidget;
