import classNames from 'classnames';
import find from 'lodash/find';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import Modal from 'app/components/Modal';
import { ToastNotification } from 'app/components/Notifications';
import { Form, Input, Select } from 'app/components/Validation';
import i18n from 'app/lib/i18n';
import * as validations from 'app/lib/validations';
import { MODAL_UPDATE_CHANNEL } from './constants';
import { getEventLabel, getFieldLabel, getOptionLabel, getTypeLabel } from './labels';
import styles from './index.styl';

// The same form creates and updates a channel. The fields come from the channel type.
class ChannelModal extends PureComponent {
    static propTypes = {
      state: PropTypes.object,
      actions: PropTypes.object
    };

    // The current values of the "select" fields
    state = {};

    checkboxes = {};

    get isUpdate() {
      return this.props.state.modal.name === MODAL_UPDATE_CHANNEL;
    }

    get type() {
      const { types, modal } = this.props.state;
      return find(types, { type: modal.params.type }) || types[0];
    }

    get value() {
      const { events } = this.props.state;
      const { type, fields } = this.type;
      const values = this.form.getValues();
      const config = {};

      fields.forEach(field => {
        const key = `${type}.${field.name}`;
        config[field.name] = field.type === 'boolean' ? this.checkboxes[key].checked : values[key];
      });

      return {
        type,
        name: values.name,
        events: events.filter(event => this.checkboxes[event].checked),
        config
      };
    }

    handleSubmit = () => {
      const { state, actions } = this.props;

      this.form.validate(err => {
        if (err) {
          return;
        }

        if (this.isUpdate) {
          actions.updateChannel(state.modal.params.id, this.value);
        } else {
          actions.createChannel(this.value);
        }
      });
    };

    renderCheckbox(key, label, defaultChecked) {
      return (
        <div className="checkbox" key={key} style={{ margin: '5px 0' }}>
          <label>
            <input
              ref={node => {
                this.checkboxes[key] = node;
              }}
              type="checkbox"
              name={key}
              defaultChecked={defaultChecked}
            />
            {label}
          </label>
        </div>
      );
    }

    getSelectValue({ name, defaultValue }) {
      const { config = {} } = this.props.state.modal.params;
      return this.state[`${this.type.type}.${name}`] ?? config[name] ?? defaultValue;
    }

    renderField = (field) => {
      const { config = {}, savedSecrets = [] } = this.props.state.modal.params;
      const { type, fields } = this.type;
      if (field.when && this.getSelectValue(find(fields, { name: field.when.name })) !== field.when.value) {
        return null;
      }

      const key = `${type}.${field.name}`; // unique, so that a change of type resets the fields
      const label = getFieldLabel(type, field.name);
      const isSaved = savedSecrets.includes(field.name);

      if (field.type === 'boolean') {
        return this.renderCheckbox(key, label, !!config[field.name]);
      }

      if (field.type === 'select') {
        return (
          <div className={styles.formGroup} key={key}>
            <label htmlFor={key}>{label}</label>
            <Select
              id={key}
              name={key}
              value={this.getSelectValue(field)}
              className={classNames('form-control', styles.formControl, styles.short)}
              onChange={(event) => {
                this.setState({ [key]: event.target.value });
              }}
            >
              {field.options.map(option => (
                <option key={option} value={option}>{getOptionLabel(type, field.name, option)}</option>
              ))}
            </Select>
          </div>
        );
      }

      return (
        <div className={styles.formGroup} key={key}>
          <label htmlFor={key}>{label}</label>
          <Input
            id={key}
            type={field.type}
            name={key}
            value={config[field.name] ?? field.defaultValue ?? ''}
            className={classNames('form-control', styles.formControl, styles.long)}
            placeholder={isSaved ? i18n._('Saved. Leave empty to keep it.') : ''}
            autoComplete={field.type === 'password' ? 'new-password' : 'off'}
            validations={(field.required && !isSaved) ? [validations.required] : []}
          />
        </div>
      );
    };

    render() {
      const { state, actions } = this.props;
      const { types, events, modal } = state;
      const { params } = modal;

      return (
        <Modal disableOverlay size="sm" onClose={actions.closeModal}>
          <Modal.Header>
            <Modal.Title>
              {i18n._('Channel')}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {params.alertMessage && (
              <ToastNotification
                style={{ margin: '-16px -24px 10px -24px' }}
                type="error"
                onDismiss={() => {
                  actions.updateModalParams({ alertMessage: '' });
                }}
              >
                {params.alertMessage}
              </ToastNotification>
            )}
            <Form
              ref={node => {
                this.form = node;
              }}
              onSubmit={(event) => {
                event.preventDefault();
              }}
            >
              <div className={styles.formFields}>
                <div className={styles.formGroup}>
                  <label htmlFor="type">{i18n._('Type')}</label>
                  <Select
                    id="type"
                    name="type"
                    value={this.type.type}
                    className={classNames('form-control', styles.formControl, styles.short)}
                    disabled={this.isUpdate}
                    onChange={(event) => {
                      actions.updateModalParams({ type: event.target.value });
                    }}
                  >
                    {types.map(({ type }) => (
                      <option key={type} value={type}>{getTypeLabel(type)}</option>
                    ))}
                  </Select>
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="name">{i18n._('Name')}</label>
                  <Input
                    id="name"
                    type="text"
                    name="name"
                    value={params.name || ''}
                    className={classNames('form-control', styles.formControl, styles.long)}
                    validations={[validations.required]}
                  />
                </div>
                {this.type.fields.map(this.renderField)}
                <div className={styles.formGroup}>
                  <label>{i18n._('Events')}</label>
                  {events.map(event => this.renderCheckbox(
                    event,
                    getEventLabel(event),
                    params.events ? params.events.includes(event) : true
                  ))}
                </div>
              </div>
            </Form>
          </Modal.Body>
          <Modal.Footer>
            <button
              type="button"
              className="btn btn-default"
              onClick={actions.closeModal}
            >
              {i18n._('Cancel')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={this.handleSubmit}
            >
              {i18n._('OK')}
            </button>
          </Modal.Footer>
        </Modal>
      );
    }
}

export default ChannelModal;
