/* eslint react/jsx-no-bind: 0 */
import chainedFunction from 'chained-function';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import { Button } from 'app/components/Buttons';
import FormGroup from 'app/components/FormGroup';
import Modal from 'app/components/Modal';
import Space from 'app/components/Space';
import Table from 'app/components/Table';
import ToggleSwitch from 'app/components/ToggleSwitch';
import portal from 'app/lib/portal';
import i18n from 'app/lib/i18n';
import {
  MODAL_CREATE_CHANNEL,
  MODAL_UPDATE_CHANNEL
} from './constants';
import { getEventLabel, getTypeLabel } from './labels';
import styles from './index.styl';

class ChannelTable extends PureComponent {
    static propTypes = {
      state: PropTypes.object,
      actions: PropTypes.object
    };

    renderEmptyText = () => {
      const { api } = this.props.state;

      if (api.err) {
        return (
          <span className="text-danger">
            {i18n._('An unexpected error has occurred.')}
          </span>
        );
      }

      if (api.fetching) {
        return (
          <span>
            <i className="fa fa-fw fa-spin fa-circle-o-notch" />
            <Space width="8" />
            {i18n._('Loading...')}
          </span>
        );
      }

      return i18n._('No data to display');
    };

    renderToolbar = () => {
      const { state, actions } = this.props;
      const isReady = !state.api.err && !state.api.fetching;

      return (
        <div className={styles.tableToolbar}>
          <button
            type="button"
            className="btn btn-default"
            disabled={!isReady}
            onClick={() => {
              actions.openModal(MODAL_CREATE_CHANNEL);
            }}
          >
            <i className="fa fa-plus" />
            <Space width="8" />
            {i18n._('Add')}
          </button>
          <span className={styles.enabled}>
            {i18n._('Send notifications')}
            <Space width="8" />
            <ToggleSwitch
              aria-label={i18n._('Send notifications')}
              checked={state.enabled}
              disabled={!isReady}
              size="sm"
              onChange={() => {
                actions.setEnabled(!state.enabled);
              }}
            />
          </span>
        </div>
      );
    };

    renderTest = (value, row) => {
      const { actions } = this.props;
      const { sending, err } = { ...row.test };

      return (
        <div>
          <button
            type="button"
            className="btn btn-xs btn-default"
            disabled={sending}
            onClick={() => {
              actions.testChannel(row.id);
            }}
          >
            {i18n._('Send test')}
          </button>
          {row.test && !sending && (
            <div className={err ? 'text-danger' : 'text-success'} role="status">
              {err || i18n._('Sent')}
            </div>
          )}
        </div>
      );
    };

    confirmDelete = (row) => {
      const { actions } = this.props;

      portal(({ onClose }) => (
        <Modal disableOverlay={false} size="xs" onClose={onClose}>
          <Modal.Header>
            <Modal.Title>
              {i18n._('Settings')}
              <Space width="8" />
              &rsaquo;
              <Space width="8" />
              {i18n._('Notifier')}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <FormGroup>
              {i18n._('Are you sure you want to delete this item?')}
            </FormGroup>
            <FormGroup>
              {row.name}
            </FormGroup>
          </Modal.Body>
          <Modal.Footer>
            <Button onClick={onClose}>
              {i18n._('Cancel')}
            </Button>
            <Button
              btnStyle="primary"
              onClick={chainedFunction(
                () => {
                  actions.deleteChannel(row.id);
                },
                onClose
              )}
            >
              {i18n._('OK')}
            </Button>
          </Modal.Footer>
        </Modal>
      ));
    };

    render() {
      const { state, actions } = this.props;
      // The table renders a row again only if its record changes
      const records = state.channels.map(channel => ({ ...channel, test: state.tests[channel.id] }));

      return (
        <Table
          bordered={false}
          justified={false}
          data={(state.api.err || state.api.fetching) ? [] : records}
          rowKey={(record) => record.id}
          emptyText={this.renderEmptyText}
          title={this.renderToolbar}
          columns={[
            {
              title: i18n._('Enabled'),
              key: 'enabled',
              render: (value, row) => (
                <ToggleSwitch
                  aria-label={`${i18n._('Enabled')}: ${row.name}`}
                  checked={row.enabled}
                  size="sm"
                  title={row.enabled ? i18n._('Enabled') : i18n._('Disabled')}
                  onChange={() => {
                    actions.updateChannel(row.id, { enabled: !row.enabled });
                  }}
                />
              )
            },
            {
              title: i18n._('Name'),
              key: 'name',
              render: (value, row) => row.name
            },
            {
              title: i18n._('Type'),
              className: 'text-nowrap',
              key: 'type',
              render: (value, row) => getTypeLabel(row.type)
            },
            {
              title: i18n._('Events'),
              key: 'events',
              render: (value, row) => (
                <div className={styles.events}>
                  {row.events.map(getEventLabel).join(', ') || '–'}
                </div>
              )
            },
            {
              title: i18n._('Test'),
              key: 'test',
              render: this.renderTest
            },
            {
              title: i18n._('Action'),
              className: 'text-nowrap',
              key: 'action',
              render: (value, row) => (
                <div>
                  <button
                    aria-label={`${i18n._('Update')}: ${row.name}`}
                    type="button"
                    className="btn btn-xs btn-default"
                    title={i18n._('Update')}
                    onClick={() => {
                      actions.openModal(MODAL_UPDATE_CHANNEL, row);
                    }}
                  >
                    <i aria-hidden="true" className="fa fa-fw fa-edit" />
                  </button>
                  <button
                    aria-label={`${i18n._('Delete')}: ${row.name}`}
                    type="button"
                    className="btn btn-xs btn-default"
                    title={i18n._('Delete')}
                    onClick={() => {
                      this.confirmDelete(row);
                    }}
                  >
                    <i aria-hidden="true" className="fa fa-fw fa-trash" />
                  </button>
                </div>
              )
            }
          ]}
        />
      );
    }
}

export default ChannelTable;
